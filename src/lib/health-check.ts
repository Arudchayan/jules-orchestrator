import { env } from "@/env";
import prisma from "@/lib/db";

export type ServiceStatus = "ok" | "unconfigured" | "error";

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

export async function probeCoreServices() {
  const db = await probeDatabase();
  const supabase = probeSupabaseConfig();
  return { db, supabase, timestamp: Date.now() };
}
