import { env } from "@/env";
import prisma from "@/lib/db";

export type ServiceStatus = "ok" | "unconfigured" | "error";

export type HealthProbeResult = {
  db: ServiceStatus;
  supabase: ServiceStatus;
  timestamp: number;
};

export async function runHealthProbes(): Promise<HealthProbeResult> {
  const [db, supabase] = await Promise.all([
    probeDatabase(),
    Promise.resolve(probeSupabaseConfig()),
  ]);

  return { db, supabase, timestamp: Date.now() };
}

export function buildHealthResponse(probes: HealthProbeResult) {
  return {
    status: probes.db === "error" ? ("degraded" as const) : ("ok" as const),
    version: "0.1.0",
    environment: env.NODE_ENV,
    uptime: process.uptime(),
    timestamp: probes.timestamp,
    services: {
      database: probes.db,
      supabase: probes.supabase,
    },
  };
}

export function buildPingResponse(probes: HealthProbeResult) {
  return {
    ok: true,
    db: probes.db,
    supabase: probes.supabase,
    timestamp: probes.timestamp,
  };
}

export async function probeDatabase(): Promise<ServiceStatus> {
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

export function probeSupabaseConfig(): ServiceStatus {
  return env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? "ok"
    : "unconfigured";
}
