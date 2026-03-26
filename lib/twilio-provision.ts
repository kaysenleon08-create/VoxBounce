import twilio from "twilio";
import { normalizeToE164 } from "@/lib/phone-format";
import { assistantNumberForUserId } from "@/lib/phone";

export type ProvisionResult =
  | { mode: "twilio"; phoneE164: string; phoneSid: string }
  | { mode: "dev"; phoneE164: string; phoneSid: null };

/**
 * Buy/configure a Twilio number with voice + SMS webhooks.
 * Falls back to deterministic dev number when Twilio is not configured.
 */
export async function provisionAssistantNumber(opts: {
  userId: string;
  voiceUrl: string;
  smsUrl: string;
}): Promise<ProvisionResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;

  if (!sid || !token) {
    const pseudo = assistantNumberForUserId(opts.userId).replace(/\D/g, "");
    const last10 = pseudo.slice(-10).padStart(10, "0");
    return {
      mode: "dev",
      phoneE164: `+1${last10}`,
      phoneSid: null,
    };
  }

  const client = twilio(sid, token);

  try {
    let selectedNumber: { phoneNumber: string } | undefined;
    let usedTollFree = false;

    try {
      const tollFree = await client.availablePhoneNumbers("US").tollFree.list({ limit: 1 });
      if (tollFree[0]?.phoneNumber) {
        selectedNumber = tollFree[0];
        usedTollFree = true;
      }
    } catch (e) {
      console.error("[twilio] toll-free search failed, falling back to local", e);
    }

    if (!selectedNumber?.phoneNumber) {
      const local = await client.availablePhoneNumbers("US").local.list({
        smsEnabled: true,
        voiceEnabled: true,
        limit: 1,
      });
      selectedNumber = local[0];
      usedTollFree = false;
    }

    if (!selectedNumber?.phoneNumber) {
      throw new Error("No Twilio numbers available");
    }

    const purchased = await client.incomingPhoneNumbers.create({
      phoneNumber: selectedNumber.phoneNumber,
      voiceUrl: opts.voiceUrl,
      voiceMethod: "POST",
      smsUrl: opts.smsUrl,
      smsMethod: "POST",
    });

    if (usedTollFree && purchased.sid) {
      try {
        const businessWebsite =
          process.env.TWILIO_TOLLFREE_BUSINESS_WEBSITE?.trim() ||
          (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "") ||
          "https://example.com";
        const notificationEmail =
          process.env.TWILIO_TOLLFREE_NOTIFICATION_EMAIL?.trim() ||
          process.env.TWILIO_NOTIFY_EMAIL?.trim() ||
          "noreply@example.com";
        const businessName =
          process.env.TWILIO_TOLLFREE_BUSINESS_NAME?.trim() || "LeadLoop Business";
        const useCaseDescription =
          process.env.TWILIO_TOLLFREE_USE_CASE_DESCRIPTION?.trim() ||
          "Transactional SMS for customer inquiries and lead follow-up.";
        const optInWorkflow =
          process.env.TWILIO_TOLLFREE_OPT_IN_WORKFLOW_DESCRIPTION?.trim() ||
          "Users opt in by texting this toll-free number or through the business web flow.";
        const cats = process.env.TWILIO_TOLLFREE_USE_CASE_CATEGORIES?.trim();
        const useCaseCategories = cats
          ? cats.split(",").map((s) => s.trim()).filter(Boolean)
          : ["CUSTOMER_CARE"];
        const messageVolume =
          process.env.TWILIO_TOLLFREE_MESSAGE_VOLUME?.trim() || "1000";
        const optInRaw = process.env.TWILIO_TOLLFREE_OPT_IN_TYPE?.trim()?.toUpperCase();
        const allowedOptIn = new Set([
          "VERBAL",
          "WEB_FORM",
          "PAPER_FORM",
          "VIA_TEXT",
          "MOBILE_QR_CODE",
          "IMPORT",
          "IMPORT_PLEASE_REPLACE",
        ]);
        const optInType = optInRaw && allowedOptIn.has(optInRaw) ? optInRaw : "WEB_FORM";
        const productionMessageSample =
          process.env.TWILIO_TOLLFREE_PRODUCTION_MESSAGE_SAMPLE?.trim() ||
          "Thanks for your message. Reply STOP to opt out.";
        const optInImageUrlsStr = process.env.TWILIO_TOLLFREE_OPT_IN_IMAGE_URLS?.trim();
        const optInImageUrls = optInImageUrlsStr
          ? optInImageUrlsStr.split(",").map((s) => s.trim()).filter(Boolean)
          : [];

        await client.messaging.v1.tollfreeVerifications.create({
          businessName,
          businessWebsite,
          notificationEmail,
          useCaseCategories,
          useCaseSummary: `${useCaseDescription}\n\nOpt-in workflow: ${optInWorkflow}`,
          productionMessageSample,
          optInImageUrls,
          optInType: optInType as
            | "VERBAL"
            | "WEB_FORM"
            | "PAPER_FORM"
            | "VIA_TEXT"
            | "MOBILE_QR_CODE"
            | "IMPORT"
            | "IMPORT_PLEASE_REPLACE",
          messageVolume,
          tollfreePhoneNumberSid: purchased.sid,
        });
      } catch (vfErr) {
        console.error("[twilio] toll-free verification failed", vfErr);
      }
    }

    const phoneE164 = normalizeToE164(purchased.phoneNumber);
    return {
      mode: "twilio",
      phoneE164,
      phoneSid: purchased.sid,
    };
  } catch (e) {
    console.error("[twilio] provision failed", e);
    const pseudo = assistantNumberForUserId(opts.userId).replace(/\D/g, "");
    const last10 = pseudo.slice(-10).padStart(10, "0");
    return {
      mode: "dev",
      phoneE164: `+1${last10}`,
      phoneSid: null,
    };
  }
}
