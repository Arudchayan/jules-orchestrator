// Security utilities
import { isIP } from "net";
import { lookup } from "dns/promises";

/**
 * Validates if an IP address is safe (not private/loopback)
 */
export function isIpSafe(ip: string): boolean {
  if (!isIP(ip)) return false;

  // Canonicalize IPv6 addresses to prevent bypasses (e.g. 0:0:0:0:0:0:0:1 vs ::1)
  if (isIP(ip) === 6) {
    try {
      // Create a URL to leverage standard IPv6 canonicalization
      const url = new URL(`http://[${ip}]`);
      let hostname = url.hostname;
      // Remove brackets if present (URL.hostname adds them for IPv6)
      if (hostname.startsWith('[') && hostname.endsWith(']')) {
        hostname = hostname.slice(1, -1);
      }
      ip = hostname;
    } catch {
      // If canonicalization fails, treat as unsafe/invalid
      return false;
    }
  }

  // IPv6 mapped IPv4 (e.g. ::ffff:127.0.0.1)
  if (ip.toLowerCase().startsWith("::ffff:")) {
    const suffix = ip.substring(7);
    if (isIP(suffix) === 4) {
      return isIpSafe(suffix);
    }
    // Block non-standard/hex mapped addresses (e.g. ::ffff:7f00:1) to be safe
    return false;
  }

  // IPv4 checks
  if (ip.startsWith("10.")) return false;
  if (ip.startsWith("192.168.")) return false;
  if (ip.startsWith("169.254.")) return false;
  if (ip.startsWith("127.")) return false;
  if (ip === "0.0.0.0") return false;

  // Carrier Grade NAT (100.64.0.0/10) => 100.64.x.x - 100.127.x.x
  if (ip.startsWith("100.")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      const second = parseInt(parts[1], 10);
      if (second >= 64 && second <= 127) return false;
    }
  }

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
  if (ip === "::1" || ip === "::") return false; // Loopback & Unspecified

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
 * Recursive to handle nested objects.
 */
export function sanitizeConfig(config: unknown): unknown {
  if (typeof config === 'string') {
    try {
      const parsed = JSON.parse(config);
      if (typeof parsed === 'object' && parsed !== null) {
        return sanitizeConfig(parsed);
      }
      return config;
    } catch {
      return config;
    }
  }

  if (typeof config !== 'object' || config === null) {
    return config;
  }

  if (Array.isArray(config)) {
    return config.map(sanitizeConfig);
  }

  const configObj = config as Record<string, unknown>;
  const safeConfig: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(configObj)) {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes("secret") ||
      lowerKey.includes("token") ||
      lowerKey.includes("password") ||
      lowerKey.includes("key") ||
      (lowerKey.includes("webhook") && lowerKey.includes("url"))
    ) {
      safeConfig[key] = "••••••••";
    } else {
      safeConfig[key] = sanitizeConfig(value);
    }
  }

  return safeConfig;
}
