import { NextResponse } from "next/server";
import { withErrorHandler } from "@/lib/api-error-handler";
import { probePing } from "@/lib/health-check";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const probe = await probePing();

  return NextResponse.json(probe, { status: probe.ok ? 200 : 503 });
}

export const GET = withErrorHandler(GET_HANDLER);
