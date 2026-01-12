import { NextRequest, NextResponse } from "next/server";
import { deleteScheduledJob, updateScheduledJob } from "@/lib/scheduled-jobs";
import type { ScheduledJob } from "@/lib/store";

interface RouteParams {
    params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;
    const body = (await request.json()) as Partial<ScheduledJob>;
    const updated = updateScheduledJob(id, body);

    if (!updated) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ job: updated });
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
    const { id } = await params;
    const deleted = deleteScheduledJob(id);

    if (!deleted) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
}
