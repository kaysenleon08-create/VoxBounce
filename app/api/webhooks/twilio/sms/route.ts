import type { NextRequest } from "next/server";
import { handleTwilioSms } from "@/lib/twilio-handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    return await handleTwilioSms(request, raw);
  } catch (e) {
    console.error("[twilio/sms]", e);
    return new Response("Server error", { status: 500 });
  }
}
