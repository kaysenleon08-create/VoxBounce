import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import twilio from "twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeToE164 } from "@/lib/phone-format";
import type { ProfileRow } from "@/lib/types/database";

export const dynamic = "force-dynamic";

function formParamsFromRawBody(rawBody: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(rawBody).entries()) {
    params[k] = v;
  }
  return params;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const params = formParamsFromRawBody(rawBody);

  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(":", "") ||
    "https";
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host") ||
    request.nextUrl.host;
  const url =
    process.env.TWILIO_WEBHOOK_CALL_URL?.trim() ||
    `${protocol}://${host}${request.nextUrl.pathname}`;

  console.log("Supabase URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);
  console.log("Supabase key exists:", !!process.env.SUPABASE_SERVICE_ROLE_KEY);
  const supabaseReady =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  if (!supabaseReady) {
    // Do not call createAdminClient() until both env vars are set
  }

  const sig = request.headers.get("x-twilio-signature");
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();

  if (!authToken || !sig) {
    return new NextResponse("Invalid Twilio signature", { status: 403 });
  }

  let isValid = false;
  try {
    isValid = twilio.validateRequest(
      process.env.TWILIO_AUTH_TOKEN!,
      request.headers.get("x-twilio-signature")!,
      url,
      params
    );
  } catch (e) {
    console.error("[api/webhook/call] validateRequest", e);
    return new NextResponse("Invalid Twilio signature", { status: 403 });
  }

  if (!isValid) {
    return new NextResponse("Invalid Twilio signature", { status: 403 });
  }

  let client: ReturnType<typeof twilio> | null = null;
  try {
    if (accountSid && authToken) {
      client = twilio(accountSid, authToken);
    }
  } catch (e) {
    console.error("[api/webhook/call] twilio client", e);
  }

  const fromNumber = process.env.TWILIO_NUMBER?.trim();
  const callerRaw = (params.From ?? "").trim();
  const callerE164 = normalizeToE164(callerRaw);
  const customerPhone: string | null = callerE164.trim() ? callerE164 : null;

  if (supabaseReady) {
    try {
      const admin = createAdminClient();

      const fetchProfileByPhone = async (phoneE164: string): Promise<ProfileRow | null> => {
        if (!phoneE164) return null;
        const { data, error } = await admin
          .from("profiles")
          .select("*")
          .eq("phone_number", phoneE164)
          .maybeSingle();
        if (error) console.error("[api/webhook/call] profiles lookup", error);
        return data as ProfileRow | null;
      };

      const toBody = normalizeToE164(params.To ?? "");
      let profile: ProfileRow | null = await fetchProfileByPhone(toBody);
      if (!profile && params.Called) {
        profile = await fetchProfileByPhone(normalizeToE164(params.Called));
      }
      if (!profile && params.ForwardedFrom) {
        profile = await fetchProfileByPhone(normalizeToE164(params.ForwardedFrom));
      }

      if (profile && customerPhone) {
        const now = new Date().toISOString();
        const companyName = (profile.business_name ?? "").trim() || "Your Company";
        const firstSmsBody = `Thanks for calling ${companyName}! Reply with your name and what service you need.`;

        const insertPayload: Record<string, unknown> = {
          business_id: profile.id,
          name: "Pending",
          status: "New",
          customer_phone: customerPhone,
          business_name: null,
          service: null,
          service_type: null,
          customer_name: null,
          message: null,
          issue_clean: null,
          chat_history: [{ role: "assistant", content: firstSmsBody, at: now }],
          custom_answers: { business_name: "" },
          follow_up_anchor_at: null,
          follow_up_5m_sent_at: null,
          follow_up_30m_sent_at: null,
          follow_up_4h_sent_at: null,
          last_customer_message_at: null,
        };

        const { error: insertError } = await admin.from("leads").insert(insertPayload);

        if (insertError) {
          console.error("[api/webhook/call] lead insert", insertError);
        }

        if (client && fromNumber) {
          try {
            await client.messages.create({
              to: customerPhone,
              from: fromNumber,
              body: firstSmsBody,
            });
          } catch (e) {
            console.error("[api/webhook/call] messages.create", e);
          }
        }
      }
    } catch (e) {
      console.error("[api/webhook/call] supabase / sms", e);
    }
  }
  const vr = new twilio.twiml.VoiceResponse();
  vr.hangup();
  return new NextResponse(vr.toString(), {
    headers: { "Content-Type": "text/xml" },
  });
}
