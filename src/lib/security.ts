// Security utilities
import { isIP } from "net";
import { lookup } from "dns/promises";
import http from "http";
import https from "https";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { env } from "@/env";

const ENCRYPTED_CONFIG_PREFIX = "enc:v1:";

const httpAgent = new http.Agent({
  keepAlive: true,
  timeout: 10000,
  scheduling: 'lifo'
});

const httpsAgent = new https.Agent({
  keepAlive: true,
  timeout: 10000,
  scheduling: 'lifo'
});

function getConfigEncryptionKey(): Buffer {
  const secret = env.INTEGRATION_CONFIG_ENCRYPTION_KEY;

  if (!secret) {
    if (env.NODE_ENV === "production") {
      throw new Error("Missing integration config encryption secret");
    }

    return createHash("sha256").update("jules-orchestrator-dev-config-key").digest();
  }

  return createHash("sha256").update(secret).digest();
}

export function encryptConfig(config: unknown): string {
  const key = getConfigEncryptionKey();
  const iv = randomBytes(12);
  const plaintext = JSON.stringify(config);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, authTag, ciphertext]).toString("base64url");

  return `${ENCRYPTED_CONFIG_PREFIX}${payload}`;
}

export function decryptConfig<T = unknown>(storedConfig: string): T {
  if (!storedConfig.startsWith(ENCRYPTED_CONFIG_PREFIX)) {
    return JSON.parse(storedConfig) as T;
  }

  const key = getConfigEncryptionKey();
  const payload = Buffer.from(storedConfig.slice(ENCRYPTED_CONFIG_PREFIX.length), "base64url");

  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const ciphertext = payload.subarray(28);

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");

  return JSON.parse(plaintext) as T;
}

// Simple in-memory cache to mitigate N+1 decryption queries during webhook floods and catalog loops
const configCache = new Map<string, { config: unknown; timestamp: number; updatedAt: number }>();
const CACHE_TTL = 60000 * 5; // 5 minutes
const MAX_CACHE_SIZE = 1000;

export function getCachedConfig<T>(integration: { id: string; config: string; updatedAt: Date }): T {
  const cached = configCache.get(integration.id);
  const now = Date.now();
  const integrationUpdatedAt = integration.updatedAt.getTime();

  if (cached && now - cached.timestamp < CACHE_TTL && cached.updatedAt === integrationUpdatedAt) {
    return cached.config as T;
  }

  let decrypted: unknown;
  try {
    decrypted = decryptConfig<T>(integration.config);
  } catch {
    decrypted = integration.config;
  }

  if (configCache.size >= MAX_CACHE_SIZE) {
    // Partial LRU eviction: remove oldest 25% to avoid full cache-miss storm
    const evictCount = Math.ceil(MAX_CACHE_SIZE * 0.25);
    let evicted = 0;
    for (const key of configCache.keys()) {
      configCache.delete(key);
      if (++evicted >= evictCount) break;
    }
  }

  configCache.set(integration.id, { config: decrypted, timestamp: now, updatedAt: integrationUpdatedAt });

  return decrypted as T;
}

/**
 * Validates if an IP address is safe (not private/loopback)
 */
export function isIpSafe(ip: string): boolean {
  if (!isIP(ip)) return false;

  // Normalize IPv6 to handle expanded formats (e.g. 0:0:0:0:0:0:0:1 -> ::1)
  if (isIP(ip) === 6) {
    try {
      const ipWithBrackets = ip.includes(":") && !ip.startsWith("[") ? `[${ip}]` : ip;
      const u = new URL(`http://${ipWithBrackets}`);
      let normalized = u.hostname;
      if (normalized.startsWith("[") && normalized.endsWith("]")) {
        normalized = normalized.slice(1, -1);
      }
      ip = normalized;
    } catch {
      return false;
    }
  }

  // Block all addresses starting with :: (Reserved 0000::/8)
  // This includes Loopback (::1), Unspecified (::), Mapped (::ffff:), and Compatible (::a.b.c.d)
  if (ip.startsWith("::")) {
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

/**
 * Safe fetch implementation that prevents SSRF via DNS rebinding.
 * It resolves the hostname to an IP, validates the IP, and then connects
 * to that specific IP while preserving the original Host header.
 */
export async function safeFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const parsedUrl = new URL(url);

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`Invalid protocol: ${parsedUrl.protocol}`);
  }

  // Basic host checks before even trying to resolve
  const hostname = parsedUrl.hostname;
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    throw new Error("Invalid or unsafe URL");
  }

  // If the hostname is already an IP address, validate it immediately.
  // http.request's lookup option is NOT called if the hostname is an IP.
  if (isIP(hostname) && !isIpSafe(hostname)) {
    throw new Error("Invalid or unsafe URL");
  }

  const lib = parsedUrl.protocol === "https:" ? https : http;
  const agent = parsedUrl.protocol === "https:" ? httpsAgent : httpAgent;

  return new Promise((resolve, reject) => {
    const req = lib.request(url, {
      method: options.method || "GET",
      headers: options.headers as http.OutgoingHttpHeaders,
      agent,
      // Custom lookup to prevent DNS rebinding
      lookup: async (hostname, _options, callback) => {
        try {
          const addresses = await lookup(hostname, { all: true });

          if (!addresses || addresses.length === 0) {
            callback(new Error(`DNS lookup failed for ${hostname}`), "", 0);
            return;
          }

          // Check ALL resolved addresses
          for (const addr of addresses) {
            if (!isIpSafe(addr.address)) {
              callback(new Error(`Unsafe IP address resolved: ${addr.address}`), "", 0);
              return;
            }
          }

          // Return the first safe address to be used for connection
          const selected = addresses[0];
          callback(null, selected.address, selected.family);
        } catch (err) {
          callback(err as NodeJS.ErrnoException, "", 0);
        }
      },
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        resolve(new Response(body, {
          status: res.statusCode,
          statusText: res.statusMessage,
          headers: res.headers as HeadersInit,
        }));
      });
    });

    req.on("error", reject);
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });

    if (options.signal) {
      options.signal.addEventListener("abort", () => {
        req.destroy();
        reject(new Error("Request aborted"));
      });
    }

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}
