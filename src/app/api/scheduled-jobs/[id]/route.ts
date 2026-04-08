import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { deleteScheduledJob, updateScheduledJob, listScheduledJobs } from "@/lib/scheduled-jobs";
import prisma from "@/lib/db";
import { withErrorHandler } from "@/lib/api-error-handler";
import { updateScheduledJobSchema } from "@/lib/validations";


interface RouteParams {
    params: Promise<{ id: string }>;
}

async function PATCH_HANDLER(request: NextRequest, { params }: RouteParams) {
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

    const { id } = await params;

    // Find the job to verify ownership
    const allJobs = await listScheduledJobs();
    const existingJob = allJobs.find(job => job.id === id);

    if (!existingJob) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    // Verify ownership of the current workflow
    const currentWorkflow = await prisma.workflow.findFirst({
        where: {
            id: existingJob.workflowId,
            userId: user.id,
        },
        select: { id: true },
    });

    if (!currentWorkflow) {
        return NextResponse.json({ error: "Forbidden: You do not own this scheduled job" }, { status: 403 });
    }

    const rawBody = await request.json();
    const result = updateScheduledJobSchema.safeParse(rawBody);

    if (!result.success) {
        return NextResponse.json(
            { error: "Invalid input", details: result.error.format() },
            { status: 400 }
        );
    }
    const body = result.data;

    // If workflowId is being updated, verify ownership of the new workflow
    if (body.workflowId && body.workflowId !== existingJob.workflowId) {
        const newWorkflow = await prisma.workflow.findFirst({
            where: {
                id: body.workflowId,
                userId: user.id,
            },
            select: { id: true },
        });

        if (!newWorkflow) {
            return NextResponse.json({ error: "Forbidden: You do not own the target workflow" }, { status: 403 });
        }
    }

    const updated = await updateScheduledJob(id, body);

    if (!updated) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ job: updated });
}

async function DELETE_HANDLER(_request: NextRequest, { params }: RouteParams) {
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

    const { id } = await params;

    // Find the job to verify ownership
    const allJobs = await listScheduledJobs();
    const existingJob = allJobs.find(job => job.id === id);

    if (!existingJob) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    // Verify ownership of the workflow
    const currentWorkflow = await prisma.workflow.findFirst({
        where: {
            id: existingJob.workflowId,
            userId: user.id,
        },
        select: { id: true },
    });

    if (!currentWorkflow) {
        return NextResponse.json({ error: "Forbidden: You do not own this scheduled job" }, { status: 403 });
    }

    const deleted = await deleteScheduledJob(id);

    if (!deleted) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
}

export const PATCH = withErrorHandler(PATCH_HANDLER);

export const DELETE = withErrorHandler(DELETE_HANDLER);
