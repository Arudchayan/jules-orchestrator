// Activity Feed API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

import { auth } from "@/auth";

// GET /api/activity - Get activity feed
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);
    const type = searchParams.get("type");

    const where: Record<string, unknown> = {};
    if (type) {
      where.type = type;
    }

    const activities = await prisma.activityLog.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
      skip: offset,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        session: {
          select: {
            id: true,
            title: true,
            state: true,
          },
        },
      },
    });

    const total = await prisma.activityLog.count({ where });

    return NextResponse.json({
      activities,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + activities.length < total,
      },
    });
  } catch (error) {
    console.error("Failed to fetch activity:", error);
    return NextResponse.json(
      { error: "Failed to fetch activity" },
      { status: 500 }
    );
  }
}

// POST /api/activity - Log an activity
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const { type, action, entityType, entityId, metadata, userId, sessionId } = body;

    if (!type || !action || !entityType || !entityId) {
      return NextResponse.json(
        { error: "type, action, entityType, and entityId are required" },
        { status: 400 }
      );
    }

    const activity = await prisma.activityLog.create({
      data: {
        type,
        action,
        entityType,
        entityId,
        metadata: metadata ? JSON.stringify(metadata) : null,
        userId,
        sessionId,
      },
    });

    return NextResponse.json({ activity });
  } catch (error) {
    console.error("Failed to log activity:", error);
    return NextResponse.json(
      { error: "Failed to log activity" },
      { status: 500 }
    );
  }
}
