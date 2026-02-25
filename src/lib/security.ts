// Security utilities
import { isIP } from "net";
import { lookup } from "dns/promises";
import { request as httpRequest, IncomingMessage } from "http";
import { request as httpsRequest, RequestOptions } from "https";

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
 * Secure fetch replacement that prevents SSRF via DNS rebinding (TOCTOU).
 * Validates the IP address and connects directly to it while preserving Host/SNI.
 * Does NOT follow redirects.
 */
export async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  const parsedUrl = new URL(url);
  const protocol = parsedUrl.protocol;

  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`Unsupported protocol: ${protocol}`);
  }

  let hostname = parsedUrl.hostname;

  // Strip brackets for IPv6
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    hostname = hostname.slice(1, -1);
  }

  // 1. Block explicit localhost/private names before resolution
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    throw new Error(`Unsafe hostname: ${hostname}`);
  }

  let ip = hostname;
  // Resolve and validate IP
  if (!isIP(hostname)) {
    const addresses = await lookup(hostname, { all: true });
    // Find first safe address
    const safeAddress = addresses.find(addr => isIpSafe(addr.address));
    if (!safeAddress) {
       throw new Error(`Unsafe hostname (resolves to private IP): ${hostname}`);
    }
    ip = safeAddress.address;
  } else {
    if (!isIpSafe(hostname)) {
       throw new Error(`Unsafe IP address: ${hostname}`);
    }
  }

  const isHttps = protocol === 'https:';
  const requestModule = isHttps ? httpsRequest : httpRequest;
  const defaultPort = isHttps ? 443 : 80;

  // Prepare headers
  const headers: Record<string, string> = {
    'Host': parsedUrl.hostname, // Original hostname for Host header
  };

  if (init?.headers) {
    if (Array.isArray(init.headers)) {
      for (const [key, value] of init.headers) {
        headers[key] = value;
      }
    } else if (init.headers instanceof Headers) {
      init.headers.forEach((value, key) => {
        headers[key] = value;
      });
    } else {
      Object.assign(headers, init.headers);
    }
  }

  const options: RequestOptions = {
    method: init?.method || 'GET',
    headers,
    hostname: ip, // Connect to validated IP
    port: parsedUrl.port || defaultPort,
    path: parsedUrl.pathname + parsedUrl.search,
    servername: parsedUrl.hostname, // SNI (Server Name Indication) must match hostname
    rejectUnauthorized: true,
  };

  return new Promise((resolve, reject) => {
    const req = requestModule(options, (res: IncomingMessage) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      res.on('end', () => {
        const body = Buffer.concat(chunks);
        const responseInit: ResponseInit = {
          status: res.statusCode || 200,
          statusText: res.statusMessage || '',
          headers: res.headers as HeadersInit,
        };

        resolve(new Response(body, responseInit));
      });
    });

    req.on('error', (err) => reject(err));

    if (init?.body) {
      // Handle string body (common case)
      if (typeof init.body === 'string') {
        req.write(init.body);
      } else if (Buffer.isBuffer(init.body)) {
        req.write(init.body);
      } else {
        // Fallback for other types
        req.write(String(init.body));
      }
    }

    req.end();
  });
}
