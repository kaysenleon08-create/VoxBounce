import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import twilio from "twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeToE164 } from "@/lib/phone-format";

export const dynamic = "force-dynamic";

function formParamsFromRawBody(rawBody: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(rawBody).entries()) {
    params[k] = v;
  }
  return params;
}

function parseAnswers(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") o[k] = v;
  }
  return o;
}

function isPlaceholderName(v: unknown): boolean {
  if (v === null || v === "Pending") return true;
  if (typeof v === "string" && !v.trim()) return true;
  return false;
}

function isEmptyStr(v: unknown): boolean {
  return !(String(v ?? "").trim());
}

function needsServiceFilled(lead: Record<string, unknown>): boolean {
  return (
    !isEmptyStr(lead.service) ||
    !isEmptyStr(lead.issue_clean) ||
    !isEmptyStr(lead.service_type)
  );
}

function businessNamePlaceholder(lead: Record<string, unknown>, answers: Record<string, string>): boolean {
  if (!isEmptyStr(lead.business_name)) return false;
  return isEmptyStr(answers.business_name);
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const url = request.url;
  const params = formParamsFromRawBody(rawBody);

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
    console.error("[api/webhook/sms] validateRequest", e);
    return new NextResponse("Invalid Twilio signature", { status: 403 });
  }

  if (!isValid) {
    return new NextResponse("Invalid Twilio signature", { status: 403 });
  }

  const from = normalizeToE164(params.From ?? "");
  const to = normalizeToE164(params.To ?? "");
  const inbound = (params.Body ?? "").trim();

  const emptyTwiml = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

  if (!from || !to || !inbound) {
    return new NextResponse(emptyTwiml, {
      headers: { "Content-Type": "text/xml" },
    });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (e) {
    console.error("[api/webhook/sms] createAdminClient", e);
    return new NextResponse(emptyTwiml, {
      headers: { "Content-Type": "text/xml" },
    });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("phone_number", to)
    .maybeSingle();

  if (!profile) {
    return new NextResponse(emptyTwiml, {
      headers: { "Content-Type": "text/xml" },
    });
  }

  const { data: leadRow } = await admin
    .from("leads")
    .select("*")
    .eq("business_id", profile.id)
    .eq("customer_phone", from)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!leadRow) {
    return new NextResponse(emptyTwiml, {
      headers: { "Content-Type": "text/xml" },
    });
  }

  const lead = leadRow as Record<string, unknown>;
  const answers = parseAnswers(lead.custom_answers);
  const updates: Record<string, unknown> = {};

  const namePending =
    isPlaceholderName(lead.name) || isPlaceholderName(lead.customer_name);

  if (namePending && inbound) {
    const n = inbound.slice(0, 120);
    updates.name = n;
    updates.customer_name = n;
  } else if (!namePending && !needsServiceFilled(lead) && inbound) {
    const s = inbound.slice(0, 500);
    updates.service_type = s;
    updates.issue_clean = s;
    updates.service_type = s;
  } else if (!namePending && needsServiceFilled(lead) && businessNamePlaceholder(lead, answers) && inbound) {
    const b = inbound.slice(0, 200);
    updates.business_name = b;
    updates.custom_answers = { ...answers, business_name: b };
  }

  if (Object.keys(updates).length > 0) {
    const { error: upErr } = await admin.from("leads").update(updates).eq("id", lead.id as string);
    if (upErr) console.error("[api/webhook/sms] lead update", upErr);
  }

  let client: ReturnType<typeof twilio> | null = null;
  try {
    if (accountSid && authToken) {
      client = twilio(accountSid, authToken);
    }
  } catch (e) {
    console.error("[api/webhook/sms] twilio client", e);
  }

  const fromNumber = process.env.TWILIO_NUMBER?.trim();

  if (client && fromNumber && Object.keys(updates).length > 0) {
    const { data: fresh } = await admin.from("leads").select("*").eq("id", lead.id as string).maybeSingle();
    if (fresh) {
      const fr = fresh as Record<string, unknown>;
      const a = parseAnswers(fr.custom_answers);
      let nextPrompt: string | null = null;
      if (isPlaceholderName(fr.name) || isPlaceholderName(fr.customer_name)) {
        nextPrompt = "What's your name?";
      } else if (!needsServiceFilled(fr)) {
        nextPrompt = "What service do you need?";
      } else if (businessNamePlaceholder(fr, a)) {
        nextPrompt = "What's your business name?";
      } else {
        nextPrompt = null;
      }

      if (nextPrompt) {
        try {
          await client.messages.create({
            to: from,
            from: fromNumber,
            body: nextPrompt,
          });
        } catch (e) {
          console.error("[api/webhook/sms] messages.create", e);
        }
      }
    }
  }

  return new NextResponse(emptyTwiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
