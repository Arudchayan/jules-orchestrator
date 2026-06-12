import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { buildHealthResponse, runHealthProbes } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const probes = await runHealthProbes();
  return NextResponse.json(buildHealthResponse(probes));
}

export const GET = withErrorHandler(GET_HANDLER);
