/** Twilio signature validation requires the exact public URL (use ngrok in dev). */
export function publicOrigin(request: Request): string {
  const explicit =
    process.env.TWILIO_WEBHOOK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  return new URL(request.url).origin;
}
