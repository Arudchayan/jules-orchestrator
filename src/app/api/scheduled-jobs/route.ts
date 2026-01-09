import { NextResponse } from "next/server";
import { createScheduledJob, listScheduledJobs } from "@/lib/scheduled-jobs";
import type { ScheduledJob } from "@/lib/store";

export async function GET() {
    return NextResponse.json({ jobs: listScheduledJobs() });
}

export async function POST(request: Request) {
    const body = (await request.json()) as Partial<ScheduledJob>;

    if (!body.workflowId || !body.cron) {
        return NextResponse.json({ error: "workflowId and cron are required." }, { status: 400 });
    }

    const newJob: ScheduledJob = {
        id: crypto.randomUUID(),
        workflowId: body.workflowId,
        cron: body.cron,
        enabled: body.enabled ?? true,
    };

    const created = createScheduledJob(newJob);

    return NextResponse.json({ job: created }, { status: 201 });
}
