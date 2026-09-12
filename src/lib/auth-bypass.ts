/**
 * Local/dev auth bypass is intentionally opt-in.
 *
 * - Middleware only skips page auth on loopback hosts.
 * - `auth()` also refuses bypass when NODE_ENV=production unless
 *   ALLOW_INSECURE_AUTH_BYPASS=true (local Docker stacks only).
 *
 * Never set ALLOW_INSECURE_AUTH_BYPASS on a publicly reachable deployment.
 *
 * Reads process.env directly (not `@/env`) so Edge middleware can import this
 * without validating server-only secrets like INTEGRATION_CONFIG_ENCRYPTION_KEY.
 */
export function isE2EAuthBypassEnabled(): boolean {
  if (process.env.E2E_BYPASS_AUTH !== "true") {
    return false;
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_AUTH_BYPASS !== "true") {
    return false;
  }

  return true;
}

export function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

/**
 * Normalize a Host / X-Forwarded-Host header value to a bare lowercase
 * hostname: first entry of a comma-separated list, brackets stripped from
 * IPv6 literals, `:port` removed (a bare IPv6 like `::1` keeps its colons).
 */
export function normalizeHostname(raw: string): string {
  const first = raw.split(",")[0].trim();
  if (first.startsWith("[")) {
    const end = first.indexOf("]");
    if (end > 1) return first.slice(1, end).trim().toLowerCase();
  }
  // Bare IPv6 (e.g. ::1) contains more than one colon; otherwise strip :port.
  const colonCount = (first.match(/:/g) ?? []).length;
  if (colonCount > 1) return first.toLowerCase();
  const colon = first.lastIndexOf(":");
  return (colon >= 0 ? first.slice(0, colon) : first).trim().toLowerCase();
}

/**
 * Fail-closed loopback check for the E2E auth bypass.
 *
 * `host` (the authoritative Host header) must be loopback. A spoofed
 * `X-Forwarded-Host: localhost` on an external Host must NOT enable the
 * bypass, and a mismatched forwarded host on a loopback Host fails closed
 * too — proxies must never widen the bypass.
 */
export function isTrustedLoopbackRequest(
  host: string | null | undefined,
  forwardedHost?: string | null | undefined,
): boolean {
  if (!host) return false;
  const hostname = normalizeHostname(host);
  if (!hostname || !isLoopbackHost(hostname)) return false;
  if (forwardedHost != null && forwardedHost.trim() !== "") {
    const forwarded = normalizeHostname(forwardedHost);
    if (!forwarded || !isLoopbackHost(forwarded)) return false;
  }
  return true;
}
