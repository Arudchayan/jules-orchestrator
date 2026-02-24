// Security utilities
import { isIP } from "net";
import { lookup } from "dns/promises";
import http from "http";
import https from "https";
import type { LookupOptions } from "net";

/**
 * Validates if an IP address is safe (not private/loopback)
 */
export function isIpSafe(ip: string): boolean {
  if (!isIP(ip)) return false;

  // Canonicalize IPv6 to catch non-standard representations
  if (isIP(ip) === 6) {
    try {
      // Use URL parser to normalize IPv6 address
      // Wrap in brackets for URL constructor
      const normalized = new URL(`http://[${ip}]`).hostname;
      // hostname includes brackets, e.g. "[::1]"
      if (normalized === "[::1]" || normalized === "[::]") return false;
    } catch {
      // If normalization fails, treat as unsafe just in case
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
 * Safe fetch replacement that validates IP address before connection
 * to prevent DNS rebinding (TOCTOU) attacks.
 */
export async function safeFetch(urlStr: string, options: RequestInit = {}): Promise<{
    ok: boolean;
    status: number;
    statusText: string;
    text: () => Promise<string>;
    json: <T = unknown>() => Promise<T>;
}> {
    const url = new URL(urlStr);

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('Invalid protocol: only http: and https: are supported');
    }

    const requestModule = url.protocol === 'https:' ? https : http;

    const requestOptions: http.RequestOptions | https.RequestOptions = {
        method: options.method || 'GET',
        headers: {
            ...Object.fromEntries(new Headers(options.headers)),
            'Host': url.hostname,
            'Accept-Encoding': 'identity',
        },
        lookup: (hostname: string, _opts: LookupOptions, cb: (err: NodeJS.ErrnoException | null, address: string, family: number) => void) => {
             lookup(hostname)
                 .then(({ address, family }) => {
                     if (!isIpSafe(address)) {
                         const err = new Error(`Unsafe IP address resolved: ${address}`);
                         (err as any).code = 'EUNSAFEIP';
                         cb(err as NodeJS.ErrnoException, address, family);
                         return;
                     }
                     cb(null, address, family);
                 })
                 .catch(err => cb(err, '', 4));
        }
    };

    return new Promise((resolve, reject) => {
        const req = requestModule.request(url, requestOptions, (res) => {
            const bodyChunks: Buffer[] = [];
            res.on('data', (chunk) => bodyChunks.push(chunk));
            res.on('end', () => {
                const body = Buffer.concat(bodyChunks).toString('utf8');
                resolve({
                    ok: res.statusCode! >= 200 && res.statusCode! < 300,
                    status: res.statusCode!,
                    statusText: res.statusMessage || '',
                    text: async () => body,
                    json: async () => JSON.parse(body),
                });
            });
        });

        req.on('error', reject);

        if (options.body) {
            req.write(options.body);
        }
        req.end();
    });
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
