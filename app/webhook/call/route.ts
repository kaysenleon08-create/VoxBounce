import type { NextRequest } from "next/server";
import { handleTwilioVoice } from "@/lib/twilio-handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    return await handleTwilioVoice(request, raw);
  } catch (e) {
    console.error("[webhook/call]", e);
    return new Response('<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>', {
      headers: { "Content-Type": "text/xml" },
    });
  }
}
