import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Lightweight unauthenticated endpoint for health/perf checks.
export async function GET() {
  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
  });
}

