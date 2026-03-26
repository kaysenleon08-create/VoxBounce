export function missedCallSmsBody(businessName: string): string {
  const name = businessName.trim() || "our team";
  return `Hey, sorry we missed your call — this is ${name}. I can help get this scheduled right now.`;
}
