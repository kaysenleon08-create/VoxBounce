import type { NextRequest } from "next/server";
import { handleTwilioVoice } from "@/lib/twilio-handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    return await handleTwilioVoice(request, raw);
  } catch (e) {
    console.error("[twilio/voice]", e);
    return new Response("Server error", { status: 500 });
  }
}
