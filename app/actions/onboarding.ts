"use server";

import { createClient } from "@/lib/supabase/server";
import { initialCustomQuestionsJson } from "@/lib/custom-questions";
import { provisionAssistantNumber } from "@/lib/twilio-provision";
import { createLeadLoopSpreadsheet } from "@/lib/google-sheets";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function webhookBase(): string {
  const u = process.env.NEXT_PUBLIC_APP_URL;
  if (u) return u.replace(/\/$/, "");
  return "http://localhost:3000";
}

export async function prepareLiveProfile(input: {
  businessName: string;
  industry: string;
}): Promise<ActionResult<{ phoneNumber: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) {
    return { ok: false, error: "Sign in required. Please refresh and try again." };
  }

  const businessName = input.businessName.trim();
  const industry = input.industry.trim();
  if (businessName.length < 2 || !industry) {
    return { ok: false, error: "Business name and industry are required." };
  }

  const { data: existing, error: selErr } = await supabase
    .from("profiles")
    .select("phone_number,custom_questions,twilio_phone_sid")
    .eq("id", user.id)
    .maybeSingle();

  if (selErr) {
    return { ok: false, error: selErr.message };
  }

  const base = webhookBase();
  const voiceUrl = `${base}/api/webhooks/twilio/voice`;
  const smsUrl = `${base}/api/webhooks/twilio/sms`;

  let phoneE164 = existing?.phone_number?.trim() || "";
  let phoneSid: string | null = existing?.twilio_phone_sid ?? null;

  if (!phoneE164) {
    const provisioned = await provisionAssistantNumber({
      userId: user.id,
      voiceUrl,
      smsUrl,
    });
    phoneE164 = provisioned.phoneE164;
    phoneSid = provisioned.phoneSid;
  }

  const custom_questions =
    Array.isArray(existing?.custom_questions) && existing.custom_questions.length > 0
      ? existing.custom_questions
      : initialCustomQuestionsJson();

  const { error: upErr } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      business_name: businessName,
      industry,
      phone_number: phoneE164,
      twilio_phone_sid: phoneSid,
      custom_questions,
    },
    { onConflict: "id" }
  );

  if (upErr) {
    return { ok: false, error: upErr.message };
  }

  return { ok: true, data: { phoneNumber: phoneE164 } };
}

export async function finalizeOnboarding(input: {
  sheetsSync: boolean;
}): Promise<ActionResult<{ done: true }>> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) {
    return { ok: false, error: "Sign in required." };
  }

  const { data: profile, error: pErr } = await supabase
    .from("profiles")
    .select("google_sheet_id,business_name")
    .eq("id", user.id)
    .maybeSingle();

  if (pErr) {
    return { ok: false, error: pErr.message };
  }

  let google_sheet_id: string | null = null;

  if (input.sheetsSync) {
    const cur = profile?.google_sheet_id;
    if (cur && cur !== "pending") {
      google_sheet_id = cur;
    } else {
      const title = `${profile?.business_name?.trim() || "Business"} — VoxBounce Leads`;
      const created = await createLeadLoopSpreadsheet(title);
      google_sheet_id = created ?? "pending";
    }
  }

  const { error: upErr } = await supabase
    .from("profiles")
    .update({ google_sheet_id })
    .eq("id", user.id);

  if (upErr) {
    return { ok: false, error: upErr.message };
  }

  return { ok: true, data: { done: true } };
}
