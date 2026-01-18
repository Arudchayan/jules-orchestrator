// Integration management API
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { auth } from "@/auth";

type IntegrationSummary = Awaited<ReturnType<typeof prisma.integration.findMany>>[number];

// GET /api/integrations - List all integrations
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const integrations = (await prisma.integration.findMany({
      include: {
        _count: {
          select: {
            events: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })) as IntegrationSummary[];

    // Don't expose sensitive config data
    const sanitized = integrations.map((integration) => {
      const config = JSON.parse(integration.config);
      const safeConfig: Record<string, unknown> = {};

      // Only expose non-sensitive fields
      for (const [key, value] of Object.entries(config)) {
        if (
          key.toLowerCase().includes("secret") ||
          key.toLowerCase().includes("token") ||
          key.toLowerCase().includes("password") ||
          key.toLowerCase().includes("key")
        ) {
          safeConfig[key] = "••••••••";
        } else {
          safeConfig[key] = value;
        }
      }

      return {
        ...integration,
        config: safeConfig,
      };
    });

    return NextResponse.json({ integrations: sanitized });
  } catch (error) {
    console.error("Failed to fetch integrations:", error);
    return NextResponse.json(
      { error: "Failed to fetch integrations" },
      { status: 500 }
    );
  }
}

// POST /api/integrations - Create a new integration
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { type, name, config } = body;

    if (!type || !name || !config) {
      return NextResponse.json(
        { error: "Type, name, and config are required" },
        { status: 400 }
      );
    }

    // Validate the integration type
    const validTypes = [
      "vercel",
      "github_actions",
      "slack",
      "discord",
      "sentry",
      "railway",
      "render",
      "flyio",
      "jira",
      "linear",
      "teams",
      "email",
      "datadog",
      "snyk",
      "dependabot",
    ];

    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: `Invalid integration type. Valid types: ${validTypes.join(", ")}` },
        { status: 400 }
      );
    }

    const integration = await prisma.integration.create({
      data: {
        type,
        name,
        config: JSON.stringify(config),
        isActive: true,
      },
    });

    return NextResponse.json({ integration });
  } catch (error) {
    console.error("Failed to create integration:", error);
    return NextResponse.json(
      { error: "Failed to create integration" },
      { status: 500 }
    );
  }
}
