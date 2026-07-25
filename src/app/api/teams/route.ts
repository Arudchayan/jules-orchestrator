import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import type { TeamsResponse } from "@/modules/shell/team-types";

export const runtime = "nodejs";

async function GET_HANDLER() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: TeamsResponse = { teams: [] };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = withErrorHandler(GET_HANDLER);
