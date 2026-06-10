import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { probeDatabase, probeSupabaseConfig } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const db = await probeDatabase();
  const supabase = probeSupabaseConfig();

  return NextResponse.json({
    ok: true,
    db,
    supabase,
    timestamp: Date.now(),
  });
}

export const GET = withErrorHandler(GET_HANDLER);
