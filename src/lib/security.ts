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
  const secret = process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY ?? env.INTEGRATION_CONFIG_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error("Missing integration config encryption secret");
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

  try {
    const key = getConfigEncryptionKey();
    const payload = Buffer.from(storedConfig.slice(ENCRYPTED_CONFIG_PREFIX.length), "base64url");

    const iv = payload.subarray(0, 12);
    const authTag = payload.subarray(12, 28);
    const ciphertext = payload.subarray(28);

    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");

    return JSON.parse(plaintext) as T;
  } catch {
    throw new Error("Failed to decrypt integration config");
  }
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

  const decrypted: unknown = decryptConfig<T>(integration.config);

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

// ---------------------------------------------------------------------------
// isIpSafe helpers
// ---------------------------------------------------------------------------

/**
 * Normalizes an IPv6 address by running it through URL parsing.
 * Returns the normalized address, or null if parsing fails.
 */
function normalizeIPv6(ip: string): string | null {
  if (isIP(ip) !== 6) return ip;

  try {
    const ipWithBrackets = ip.includes(":") && !ip.startsWith("[") ? `[${ip}]` : ip;
    const u = new URL(`http://${ipWithBrackets}`);
    let normalized = u.hostname;
    if (normalized.startsWith("[") && normalized.endsWith("]")) {
      normalized = normalized.slice(1, -1);
    }
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Checks if the IP falls within the Carrier Grade NAT range (100.64.0.0/10).
 */
function isCarrierGradeNat(ip: string): boolean {
  if (!ip.startsWith("100.")) return false;
  const parts = ip.split(".");
  return parts.length === 4 && parseInt(parts[1], 10) >= 64 && parseInt(parts[1], 10) <= 127;
}

/**
 * Checks if the IP falls within the private 172.16.0.0/12 range.
 */
function isPrivate172Range(ip: string): boolean {
  if (!ip.startsWith("172.")) return false;
  const parts = ip.split(".");
  return parts.length === 4 && parseInt(parts[1], 10) >= 16 && parseInt(parts[1], 10) <= 31;
}

/**
 * Checks for unsafe IPv6 prefixes:
 * - Unique local fc00::/7
 * - Link-local fe80::/10
 * - Deprecated site-local fec0::/10
 * - Multicast ff00::/8
 */
function isUnsafeIPv6Prefix(ip: string): boolean {
  const lower = ip.toLowerCase();
  return (
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    /^fe[89a-f]/.test(lower) ||
    lower.startsWith("ff")
  );
}

/**
 * Checks for private, loopback, link-local, multicast, and reserved IPv4 ranges.
 */
function isUnsafeIPv4(ip: string): boolean {
  if (!ip.includes(".")) return false;
  const parts = ip.split(".").map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }

  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return true;
  if (a === 203 && b === 0 && c === 113) return true;

  return false;
}

/** Matchers for known private/reserved IP ranges. */
const PRIVATE_IP_MATCHERS: ReadonlyArray<(ip: string) => boolean> = [
  (ip) => ip.startsWith("10."),
  (ip) => ip.startsWith("192.168."),
  (ip) => ip.startsWith("169.254."),
  (ip) => ip.startsWith("127."),
  (ip) => ip === "0.0.0.0",
  isCarrierGradeNat,
  isPrivate172Range,
  isUnsafeIPv4,
  isUnsafeIPv6Prefix,
];

// ---------------------------------------------------------------------------
// isIpSafe
// ---------------------------------------------------------------------------

/**
 * Validates if an IP address is safe (not private/loopback)
 */
export function isIpSafe(ip: string): boolean {
  if (!isIP(ip)) return false;

  const normalized = normalizeIPv6(ip);
  if (normalized === null) return false;
  ip = normalized.toLowerCase();

  // Block all addresses starting with :: (Reserved 0000::/8)
  // This includes Loopback (::1), Unspecified (::), Mapped (::ffff:), and Compatible (::a.b.c.d)
  if (ip.startsWith("::")) return false;

  // Check against known private/reserved IP ranges
  for (const match of PRIVATE_IP_MATCHERS) {
    if (match(ip)) return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// validateUrlSafety helpers
// ---------------------------------------------------------------------------

/**
 * Strips brackets from an IPv6 hostname if present.
 */
function stripIPv6Brackets(hostname: string): string {
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return hostname.slice(1, -1);
  }
  return hostname;
}

/**
 * Returns true if the hostname is a well-known localhost identifier.
 */
function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

// ---------------------------------------------------------------------------
// validateUrlSafety
// ---------------------------------------------------------------------------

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
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const hostname = stripIPv6Brackets(parsed.hostname).trim().toLowerCase().replace(/\.$/, "");

  // Block localhost explicitly
  if (isLocalHost(hostname)) return false;

  // If hostname is already an IP, validate directly
  if (isIP(hostname)) return isIpSafe(hostname);

  // Resolve DNS
  try {
    const addresses = await lookup(hostname, { all: true });
    for (const addr of addresses) {
      if (!isIpSafe(addr.address)) return false;
    }
  } catch {
    // DNS lookup failed - could be invalid domain or network issue
    // Treat as unsafe/invalid to be safe
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// sanitizeConfig helpers
// ---------------------------------------------------------------------------

const SENSITIVE_KEY_PATTERNS = ["secret", "token", "password", "key"];
export const MASKED_VALUE = "••••••••";

/**
 * Determines if a configuration key contains sensitive information that should be masked.
 */
function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    SENSITIVE_KEY_PATTERNS.some((p) => lower.includes(p)) ||
    (lower.includes("webhook") && lower.includes("url"))
  );
}

/**
 * Attempts to parse a string as JSON. If the result is an object/array it is
 * returned; otherwise the original string is returned unchanged.
 */
function tryParseJson(value: string): unknown {
  try {
    const parsed = JSON.parse(value);
    if (typeof parsed === "object" && parsed !== null) return parsed;
  } catch {
    // Not valid JSON
  }
  return value;
}

// ---------------------------------------------------------------------------
// sanitizeConfig
// ---------------------------------------------------------------------------

/**
 * Sanitizes a configuration object by masking sensitive values.
 * Masks values for keys containing 'secret', 'token', 'password', or 'key'.
 * Recursive to handle nested objects.
 */
export function sanitizeConfig(config: unknown): unknown {
  if (typeof config === "string") {
    const parsed = tryParseJson(config);
    if (parsed !== config) return sanitizeConfig(parsed as Record<string, unknown>);
    return config;
  }

  if (typeof config !== "object" || config === null) return config;

  if (Array.isArray(config)) return config.map(sanitizeConfig);

  const configObj = config as Record<string, unknown>;
  const safeConfig: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(configObj)) {
    if (isSensitiveKey(key)) {
      safeConfig[key] = MASKED_VALUE;
    } else {
      safeConfig[key] = sanitizeConfig(value);
    }
  }

  return safeConfig;
}

/**
 * Deep-scans a value for the masked sentinel left by sanitizeConfig.
 * Returns true if any string contains MASKED_VALUE.
 */
export function containsMaskedValue(value: unknown): boolean {
  if (typeof value === "string") {
    return value.includes(MASKED_VALUE);
  }
  if (Array.isArray(value)) {
    return value.some(containsMaskedValue);
  }
  if (typeof value === "object" && value !== null) {
    return Object.values(value).some(containsMaskedValue);
  }
  return false;
}

// ---------------------------------------------------------------------------
// safeFetch helpers
// ---------------------------------------------------------------------------

/**
 * Throws if the URL's protocol is not http or https.
 */
function assertAllowedProtocol(parsedUrl: URL): void {
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`Invalid protocol: ${parsedUrl.protocol}`);
  }
}

/**
 * Throws if the hostname is a well-known localhost identifier or an unsafe IP.
 */
function assertSafeHostname(hostname: string): void {
  const normalized = stripIPv6Brackets(hostname).trim().toLowerCase().replace(/\.$/, "");
  if (!normalized || isLocalHost(normalized)) {
    throw new Error("Invalid or unsafe URL");
  }
  if (isIP(normalized) && !isIpSafe(normalized)) {
    throw new Error("Invalid or unsafe URL");
  }
}

/**
 * DNS lookup callback that validates all resolved addresses via isIpSafe.
 * Prevents SSRF via DNS rebinding.
 */
async function dnsLookupSafe(
  hostname: string,
  _options: object,
  callback: (err: NodeJS.ErrnoException | null, address: string, family: number) => void,
): Promise<void> {
  try {
    const addresses = await lookup(hostname, { all: true });

    if (!addresses || addresses.length === 0) {
      callback(new Error(`DNS lookup failed for ${hostname}`), "", 0);
      return;
    }

    for (const addr of addresses) {
      if (!isIpSafe(addr.address)) {
        callback(new Error(`Unsafe IP address resolved: ${addr.address}`), "", 0);
        return;
      }
    }

    const selected = addresses[0];
    callback(null, selected.address, selected.family);
  } catch (err) {
    callback(err as NodeJS.ErrnoException, "", 0);
  }
}

// ---------------------------------------------------------------------------
// safeFetch
// ---------------------------------------------------------------------------

const MAX_SAFE_FETCH_BYTES = 1024 * 1024;

/**
 * Safe fetch implementation that prevents SSRF via DNS rebinding.
 * It resolves the hostname to an IP, validates the IP, and then connects
 * to that specific IP while preserving the original Host header.
 */
export async function safeFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const parsedUrl = new URL(url);

  assertAllowedProtocol(parsedUrl);

  // Basic host checks before even trying to resolve
  const hostname = parsedUrl.hostname;
  assertSafeHostname(hostname);

  if (options.signal?.aborted) {
    throw new Error("Request aborted");
  }

  const lib = parsedUrl.protocol === "https:" ? https : http;
  const agent = parsedUrl.protocol === "https:" ? httpsAgent : httpAgent;

  return new Promise((resolve, reject) => {
    let settled = false;
    let activeRequest: http.ClientRequest | null = null;

    const cleanup = () => {
      options.signal?.removeEventListener("abort", onAbort);
    };
    const resolveOnce = (response: Response) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(response);
    };
    const rejectOnce = (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onAbort = () => {
      activeRequest?.destroy();
      rejectOnce(new Error("Request aborted"));
    };

    const req = lib.request(url, {
      method: options.method || "GET",
      headers: options.headers as http.OutgoingHttpHeaders,
      agent,
      // Custom lookup to prevent DNS rebinding
      lookup: dnsLookupSafe,
    }, (res) => {
      const chunks: Buffer[] = [];
      let totalBytes = 0;

      res.on("data", (chunk: Buffer) => {
        if (settled) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_SAFE_FETCH_BYTES) {
          res.destroy();
          rejectOnce(new Error("Response too large"));
          return;
        }
        chunks.push(chunk);
      });
      res.on("aborted", () => {
        rejectOnce(new Error("Response aborted"));
      });
      res.on("error", (error) => {
        rejectOnce(error);
      });
      res.on("close", () => {
        if (!res.complete) {
          rejectOnce(new Error("Response closed prematurely"));
        }
      });
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        resolveOnce(new Response(body, {
          status: res.statusCode,
          statusText: res.statusMessage,
          headers: res.headers as HeadersInit,
        }));
      });
    });
    activeRequest = req;

    req.on("error", rejectOnce);
    req.setTimeout(10000, () => {
      req.destroy();
      rejectOnce(new Error("Request timed out"));
    });

    options.signal?.addEventListener("abort", onAbort, { once: true });

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}
