// Security utilities
import { isIP } from "net";
import { lookup } from "dns/promises";
import crypto from "crypto";
import { verifyHmacSignature } from "@/lib/integrations/utils";

/**
 * Validates if an IP address is safe (not private/loopback)
 */
function isIpSafe(ip: string): boolean {
  if (!isIP(ip)) return false;

  // IPv4 checks
  if (ip.startsWith("10.")) return false;
  if (ip.startsWith("192.168.")) return false;
  if (ip.startsWith("169.254.")) return false;
  if (ip.startsWith("127.")) return false;
  if (ip === "0.0.0.0") return false;

  // 172.16.x.x - 172.31.x.x
  if (ip.startsWith("172.")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      const second = parseInt(parts[1], 10);
      if (second >= 16 && second <= 31) return false;
    }
  }

  // IPv6 checks (basic)
  if (ip.startsWith("fc") || ip.startsWith("fd")) return false; // Unique local
  if (ip.startsWith("fe80")) return false; // Link-local
  if (ip === "::1") return false; // Loopback

  return true;
}

/**
 * Validates if a URL is safe to request (prevents SSRF)
 * Blocks:
 * - Non-http/https protocols
 * - Localhost / Loopback
 * - Private IP ranges
 * - Link-local addresses
 * - DNS names resolving to private IPs
 */
export async function validateUrlSafety(url: string): Promise<boolean> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }

    let hostname = parsed.hostname;

    // Strip brackets for IPv6
    if (hostname.startsWith("[") && hostname.endsWith("]")) {
      hostname = hostname.slice(1, -1);
    }

    // Block localhost explicitly
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return false;
    }

    // If hostname is already an IP, validate directly
    if (isIP(hostname)) {
      return isIpSafe(hostname);
    }

    // Resolve DNS
    try {
        const addresses = await lookup(hostname, { all: true });
        // Check all resolved addresses
        for (const addr of addresses) {
            if (!isIpSafe(addr.address)) {
                return false;
            }
        }
    } catch {
        // DNS lookup failed - could be invalid domain or network issue
        // Treat as unsafe/invalid to be safe
        return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Sanitizes a configuration object by masking sensitive values.
 * Masks values for keys containing 'secret', 'token', 'password', or 'key'.
 */
export function sanitizeConfig(config: Record<string, unknown> | string): Record<string, unknown> {
  const configObj = typeof config === 'string' ? JSON.parse(config) : config;
  const safeConfig: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(configObj)) {
    if (
      key.toLowerCase().includes("secret") ||
      key.toLowerCase().includes("token") ||
      key.toLowerCase().includes("password") ||
      key.toLowerCase().includes("key")
    ) {
      safeConfig[key] = "••••••••";
    } else {
      safeConfig[key] = value;
    }
  }

  return safeConfig;
}

export function verifyWebhookSignature(
  provider: "github" | "slack" | "vercel",
  payload: string,
  headers: Headers,
  secret: string
): boolean {
  if (!secret) return false;

  switch (provider) {
    case "github": {
      const signature = headers.get("x-hub-signature-256") || headers.get("x-hub-signature") || "";
      if (!signature) return false;
      return verifyHmacSignature(payload, signature, secret, "sha256");
    }
    case "vercel": {
      const signature = headers.get("x-vercel-signature") || "";
      if (!signature) return false;
      return verifyHmacSignature(payload, signature, secret, "sha1");
    }
    case "slack": {
      const timestamp = headers.get("x-slack-request-timestamp") || "";
      const signature = headers.get("x-slack-signature") || "";
      if (!timestamp || !signature) return false;
      const baseString = `v0:${timestamp}:${payload}`;
      const expected = `v0=${crypto.createHmac("sha256", secret).update(baseString).digest("hex")}`;
      const signatureBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expected);
      if (signatureBuffer.length !== expectedBuffer.length) return false;
      return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
    }
    default:
      return false;
  }
}
