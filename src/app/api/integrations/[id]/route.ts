// Individual integration management
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { sanitizeConfig } from "@/lib/security";
import { auth } from "@/auth";
import { decryptConfig, encryptConfig } from "@/lib/encryption";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/integrations/[id] - Get integration details
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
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
    if (integration.deletedAt) {
      return NextResponse.json(
        { error: "Integration not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      integration: {
        ...integration,
        config: sanitizeConfig(decryptConfig(integration.config)),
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
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, config, isActive } = body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (config !== undefined) updateData.config = JSON.stringify(encryptConfig(config));
    if (isActive !== undefined) updateData.isActive = isActive;

    const integration = await prisma.integration.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      integration: {
        ...integration,
        config: sanitizeConfig(decryptConfig(integration.config)),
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
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    await prisma.integration.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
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
