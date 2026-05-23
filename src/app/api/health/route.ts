import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import { probeDatabase, probeSupabaseConfig } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const db = await probeDatabase();
  const supabase = probeSupabaseConfig();

  return NextResponse.json({
    status: db === "error" ? "degraded" : "ok",
    version: "0.1.0",
    environment: env.NODE_ENV,
    uptime: process.uptime(),
    timestamp: Date.now(),
    services: {
      database: db,
      supabase,
    },
  });
}

export const GET = withErrorHandler(GET_HANDLER);
