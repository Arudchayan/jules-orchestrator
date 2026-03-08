import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";


export const runtime = "nodejs";

// Lightweight unauthenticated endpoint for health/perf checks.
async function GET_HANDLER() {
  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
  });
}


export const GET = withErrorHandler(GET_HANDLER);
