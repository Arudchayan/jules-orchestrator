import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { runScheduledJobs } from "@/lib/scheduled-jobs";

export async function POST() {
    const session = await auth();
    if (!session) {
        // If no session, check for a secret header (for cron jobs)
        // For now, strict auth is better than open access
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const result = runScheduledJobs();
    return NextResponse.json(result);
}
