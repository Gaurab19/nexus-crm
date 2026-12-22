/**
 * Accepts only paths on this site. Without this, `/sign-in?next=https://evil.example` would send people
 * from our real sign-in page to an attacker's copy of it.
 */
export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // Browsers read "//host" and "/\host" as another site, so let the URL parser decide.
  const base = "http://internal.invalid";
  if (!URL.canParse(value, base)) return fallback;
  const url = new URL(value, base);
  return url.origin === base ? url.pathname + url.search + url.hash : fallback;
}
