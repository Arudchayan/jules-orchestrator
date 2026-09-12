import { env } from "@/env";
import prisma from "@/lib/db";

export type ServiceStatus = "ok" | "unconfigured" | "error";

export type DbPingStatus = "up" | "down" | "unconfigured";
export type JulesPingStatus = "reachable" | "unreachable" | "skipped";

export interface TimedCheck<TStatus extends string> {
  status: TStatus;
  /** Milliseconds for the live probe, or null when skipped. */
  latencyMs: number | null;
}

export interface PingProbe {
  ok: boolean;
  buildSha: string;
  db: TimedCheck<DbPingStatus>;
  jules: TimedCheck<JulesPingStatus>;
  timestamp: number;
}

const JULES_API_BASE = "https://jules.googleapis.com/v1alpha";
const JULES_PROBE_TIMEOUT_MS = 3000;
/**
 * Cache the Jules probe so high-frequency /api/ping callers (perf smoke,
 * load balancers) don't hammer the upstream API on every request.
 */
const JULES_PROBE_TTL_MS = 60_000;

let julesProbeCache: { at: number; check: TimedCheck<JulesPingStatus> } | null = null;

/** Test-only reset for the Jules probe cache. */
export function __resetJulesProbeCacheForTests(): void {
  julesProbeCache = null;
}

export function getBuildSha(): string {
  return env.VERCEL_GIT_COMMIT_SHA?.trim() || env.BUILD_SHA?.trim() || "unknown";
}

async function probeDatabase(): Promise<ServiceStatus> {
  if (!env.DATABASE_URL) {
    return "unconfigured";
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return "ok";
  } catch {
    return "error";
  }
}

function probeSupabaseConfig(): ServiceStatus {
  return env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? "ok"
    : "unconfigured";
}

export async function probeCoreServices() {
  const db = await probeDatabase();
  const supabase = probeSupabaseConfig();
  return { db, supabase, timestamp: Date.now() };
}

export async function probeDatabaseDetailed(): Promise<TimedCheck<DbPingStatus>> {
  if (!env.DATABASE_URL) {
    return { status: "unconfigured", latencyMs: null };
  }

  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "up", latencyMs: Date.now() - started };
  } catch {
    return { status: "down", latencyMs: Date.now() - started };
  }
}

async function probeJulesLive(
  fetchImpl: typeof fetch,
): Promise<TimedCheck<JulesPingStatus>> {
  const apiKey = env.JULES_API_KEY?.trim();
  if (!apiKey) {
    return { status: "skipped", latencyMs: null };
  }

  const started = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), JULES_PROBE_TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${JULES_API_BASE}/sources?pageSize=1`, {
      headers: { "x-goog-api-key": apiKey },
      signal: controller.signal,
    });
    // Drain the body so sockets are reused; any HTTP answer (even 4xx for a
    // bad key) proves the API is reachable.
    await response.text().catch(() => undefined);
    return { status: "reachable", latencyMs: Date.now() - started };
  } catch {
    return { status: "unreachable", latencyMs: Date.now() - started };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function probeJules(
  fetchImpl: typeof fetch = fetch,
): Promise<TimedCheck<JulesPingStatus>> {
  const cached = julesProbeCache;
  if (cached && Date.now() - cached.at < JULES_PROBE_TTL_MS) {
    return cached.check;
  }
  const check = await probeJulesLive(fetchImpl);
  julesProbeCache = { at: Date.now(), check };
  return check;
}

export async function probePing(
  fetchImpl: typeof fetch = fetch,
): Promise<PingProbe> {
  const [db, jules] = await Promise.all([
    probeDatabaseDetailed(),
    probeJules(fetchImpl),
  ]);
  const degraded = db.status === "down" || jules.status === "unreachable";
  return {
    ok: !degraded,
    buildSha: getBuildSha(),
    db,
    jules,
    timestamp: Date.now(),
  };
}
