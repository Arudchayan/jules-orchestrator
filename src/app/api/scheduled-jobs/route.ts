import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createScheduledJob, listScheduledJobs } from "@/lib/scheduled-jobs";
import type { ScheduledJob } from "@/lib/store";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { createScheduledJobSchema } from "@/lib/validations";


async function GET_HANDLER() {
    const session = await auth();
    if (!session || !session.user?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
    });

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get all workflows owned by this user
    const userWorkflows = await prisma.workflow.findMany({
        where: { userId: user.id },
        select: { id: true },
    });

    const userWorkflowIds = new Set(userWorkflows.map(w => w.id));

    // Filter in-memory jobs to only those belonging to user's workflows
    const allJobs = await listScheduledJobs();
    const authorizedJobs = allJobs.filter(job => userWorkflowIds.has(job.workflowId));

    return NextResponse.json({ jobs: authorizedJobs });
}

async function POST_HANDLER(request: Request) {
    const session = await auth();
    if (!session || !session.user?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await request.json();
    const result = createScheduledJobSchema.safeParse(rawBody);

    if (!result.success) {
        return NextResponse.json(
            { error: "Invalid input", details: result.error.format() },
            { status: 400 }
        );
    }
    const body = result.data;

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
    });

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ownership of the workflow
    const workflow = await prisma.workflow.findFirst({
        where: {
            id: body.workflowId,
            userId: user.id,
        },
        select: { id: true },
    });

    if (!workflow) {
        return NextResponse.json({ error: "Forbidden: You do not own this workflow" }, { status: 403 });
    }

    const newJob = {
        workflowId: body.workflowId,
        cron: body.cron,
        enabled: body.enabled ?? true,
        timezone: "UTC",
        lastRun: null,
        nextRun: null,
    };

    const created = await createScheduledJob(newJob);

    return NextResponse.json({ job: created }, { status: 201 });
}

export const GET = withErrorHandler(GET_HANDLER);

export const POST = withErrorHandler(POST_HANDLER);
