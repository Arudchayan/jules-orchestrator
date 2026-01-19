import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createScheduledJob, listScheduledJobs } from "@/lib/scheduled-jobs";
import type { ScheduledJob } from "@/lib/store";

export async function GET() {
    const session = await auth();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ jobs: listScheduledJobs() });
}

export async function POST(request: Request) {
    const session = await auth();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
