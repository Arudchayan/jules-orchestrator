import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import prisma from "@/lib/db";

export const runtime = "nodejs";

async function GET_HANDLER() {
  let db: "ok" | "unconfigured" | "error" = "unconfigured";
  if (env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      db = "ok";
    } catch {
      db = "error";
    }
  }

  const supabase: "ok" | "unconfigured" | "error" =
    env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? "ok"
      : "unconfigured";

  return NextResponse.json({
    ok: true,
    db,
    supabase,
    timestamp: Date.now(),
  });
}

export const GET = withErrorHandler(GET_HANDLER);
