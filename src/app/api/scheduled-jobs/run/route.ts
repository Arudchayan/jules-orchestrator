import { NextResponse } from "next/server";
import { runScheduledJobs } from "@/lib/scheduled-jobs";

export async function POST() {
    const result = runScheduledJobs();
    return NextResponse.json(result);
}
