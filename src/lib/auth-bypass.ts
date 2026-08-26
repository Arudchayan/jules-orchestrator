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
