// Security utilities
import { isIP } from "net";

/**
 * Validates if a URL is safe to request (prevents SSRF)
 * Blocks:
 * - Non-http/https protocols
 * - Localhost / Loopback
 * - Private IP ranges
 * - Link-local addresses
 */
export function isSafeUrl(url: string): boolean {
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

    // Block localhost
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return false;
    }

    // Check if hostname is an IP
    if (isIP(hostname)) {
      // IPv4 checks
      if (hostname.startsWith("10.")) return false;
      if (hostname.startsWith("192.168.")) return false;
      if (hostname.startsWith("169.254.")) return false;
      if (hostname.startsWith("127.")) return false;
      if (hostname === "0.0.0.0") return false;

      // 172.16.x.x - 172.31.x.x
      if (hostname.startsWith("172.")) {
        const parts = hostname.split(".");
        if (parts.length === 4) {
          const second = parseInt(parts[1], 10);
          if (second >= 16 && second <= 31) return false;
        }
      }

      // IPv6 checks (basic)
      if (hostname.startsWith("fc") || hostname.startsWith("fd")) return false; // Unique local
      if (hostname.startsWith("fe80")) return false; // Link-local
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
