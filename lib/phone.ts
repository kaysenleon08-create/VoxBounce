/** Deterministic display number per user (until Twilio assigns a real line). */
export function assistantNumberForUserId(userId: string): string {
  let h = 0;
  for (let i = 0; i < userId.length; i++) {
    h = (Math.imul(31, h) + userId.charCodeAt(i)) | 0;
  }
  const mid = 200 + (Math.abs(h) % 800);
  const last = 1000 + (Math.abs(h >>> 0) % 9000);
  return `(555) ${String(mid).padStart(3, "0")}-${last}`;
}
