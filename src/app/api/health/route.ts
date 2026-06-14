import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import { probeCoreServices } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const { db, supabase, timestamp } = await probeCoreServices();

  return NextResponse.json({
    status: db === "error" ? "degraded" : "ok",
    version: "0.1.0",
    environment: env.NODE_ENV,
    uptime: process.uptime(),
    timestamp,
    services: {
      database: db,
      supabase,
    },
  });
}

export const GET = withErrorHandler(GET_HANDLER);
