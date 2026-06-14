import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { probeCoreServices } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const { db, supabase, timestamp } = await probeCoreServices();

  return NextResponse.json({
    ok: true,
    db,
    supabase,
    timestamp,
  });
}

export const GET = withErrorHandler(GET_HANDLER);
