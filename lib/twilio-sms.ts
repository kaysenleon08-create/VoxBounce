import twilio from "twilio";

export function getTwilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  return twilio(sid, token);
}

export async function sendSms(toE164: string, body: string, fromE164: string) {
  const client = getTwilioClient();
  if (!client) {
    console.warn("[twilio] sendSms skipped — credentials missing");
    return { ok: false as const, error: "twilio_not_configured" };
  }
  try {
    await client.messages.create({
      to: toE164,
      from: fromE164,
      body: body.slice(0, 1600),
    });
    return { ok: true as const };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "twilio_error";
    console.error("[twilio] sendSms", msg);
    return { ok: false as const, error: msg };
  }
}
