/**
 * Only allow same-origin relative paths after login (open redirect safe).
 */
export function safeRedirectPath(raw: string | null | undefined): string {
  if (raw == null || typeof raw !== "string") return "/onboarding";
  const t = raw.trim();
  if (!t.startsWith("/") || t.startsWith("//")) return "/onboarding";
  if (t.includes("\\") || t.includes(":")) return "/onboarding";
  return t;
}

export function loginUrlWithRedirect(returnPath: string): string {
  const next = safeRedirectPath(returnPath);
  return `/auth/login?redirect=${encodeURIComponent(next)}`;
}
