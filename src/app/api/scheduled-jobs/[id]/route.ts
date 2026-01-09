import { NextResponse } from "next/server";
import { deleteScheduledJob, updateScheduledJob } from "@/lib/scheduled-jobs";
import type { ScheduledJob } from "@/lib/store";

interface RouteParams {
    params: { id: string };
}

export async function PATCH(request: Request, { params }: RouteParams) {
    const body = (await request.json()) as Partial<ScheduledJob>;
    const updated = updateScheduledJob(params.id, body);

    if (!updated) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ job: updated });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
    const deleted = deleteScheduledJob(params.id);

    if (!deleted) {
        return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
}
