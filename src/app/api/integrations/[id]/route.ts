// Individual integration management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { sanitizeConfig } from "@/lib/security";
import { auth } from "@/auth";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/integrations/[id] - Get integration details
export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const integration = await prisma.integration.findUnique({
      where: { id },
      include: {
        events: {
          take: 50,
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!integration) {
      return NextResponse.json(
        { error: "Integration not found" },
        { status: 404 }
      );
    }

    // Authorization check
    let isAuthorized = false;

    // 1. Owner
    if (integration.userId === user.id) {
      isAuthorized = true;
    }
    // 2. Team Member (if teamId is present)
    else if (integration.teamId && user.teamMemberships.some((m) => m.teamId === integration.teamId)) {
      isAuthorized = true;
    }
    // 3. Truly Public (No user, no team)
    else if (!integration.userId && !integration.teamId) {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      integration: {
        ...integration,
        config: sanitizeConfig(integration.config as string),
      },
    });
  } catch (error) {
    console.error("Failed to fetch integration:", error);
    return NextResponse.json(
      { error: "Failed to fetch integration" },
      { status: 500 }
    );
  }
}

// PATCH /api/integrations/[id] - Update integration
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Check ownership before update
    const existing = await prisma.integration.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Integration not found" }, { status: 404 });
    }

    // Check authorization
    let isAuthorized = false;

    // 1. Owner
    if (existing.userId === user.id) {
      isAuthorized = true;
    }
    // 2. Team Member (if teamId is present)
    else if (existing.teamId && user.teamMemberships.some((m) => m.teamId === existing.teamId)) {
      isAuthorized = true;
    }

    // Note: Public/System integrations (no user, no team) are READ-ONLY via API.

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { name, config, isActive } = body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (config !== undefined) updateData.config = JSON.stringify(config);
    if (isActive !== undefined) updateData.isActive = isActive;

    const integration = await prisma.integration.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      integration: {
        ...integration,
        config: sanitizeConfig(integration.config as string),
      },
    });
  } catch (error) {
    console.error("Failed to update integration:", error);
    return NextResponse.json(
      { error: "Failed to update integration" },
      { status: 500 }
    );
  }
}

// DELETE /api/integrations/[id] - Delete integration
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { teamMemberships: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Check ownership before delete
    const existing = await prisma.integration.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Integration not found" }, { status: 404 });
    }

    // Check authorization
    let isAuthorized = false;

    // 1. Owner
    if (existing.userId === user.id) {
      isAuthorized = true;
    }
    // 2. Team Member (if teamId is present)
    else if (existing.teamId && user.teamMemberships.some((m) => m.teamId === existing.teamId)) {
      isAuthorized = true;
    }

    // Note: Public/System integrations (no user, no team) are READ-ONLY via API.

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.integration.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete integration:", error);
    return NextResponse.json(
      { error: "Failed to delete integration" },
      { status: 500 }
    );
  }
}
