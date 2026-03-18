// Natural Language Workflow API
import { NextRequest, NextResponse } from "next/server";
import { hasCycles } from "@/lib/workflow-engine.cycle-detector";
import { createWorkflowFromDescription, NLP_EXAMPLES } from "@/lib/workflow-nlp";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders, combineRateLimits } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";
import { logger } from "@/lib/logger";


const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_NAME_LENGTH = 100;

// POST /api/workflows/nlp - Create workflow from natural language
async function POST_HANDLER(request: NextRequest) {
  // Rate limiting (IP based)
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`nlp:post:${ip}`, RATE_LIMITS.search); // Using search limit (60/min) as it's computationally heavier

  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let activeRateLimit = rateLimit;

  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting by user
    const userId = session.user?.email || session.user?.id;
    if (userId) {
      const userRateLimit = checkRateLimit(`nlp:post:user:${userId}`, RATE_LIMITS.search);
      activeRateLimit = combineRateLimits(activeRateLimit, userRateLimit);

      if (!activeRateLimit.success) {
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429, headers: rateLimitHeaders(activeRateLimit) }
        );
      }
    }

    const body = await request.json();
    const { name, description } = body;

    if (!description) {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    // Input validation
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        { error: `Description is too long (max ${MAX_DESCRIPTION_LENGTH} characters)` },
        { status: 400, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    if (name && name.length > MAX_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Name is too long (max ${MAX_NAME_LENGTH} characters)` },
        { status: 400, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    const result = createWorkflowFromDescription(
      name || "Workflow from Description",
      description
    );

    if (result.errors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          errors: result.errors,
          suggestions: result.suggestions,
        },
        { status: 400, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    if (result.workflow && hasCycles(result.workflow)) {
      return NextResponse.json(
        { error: "Generated workflow contains infinite loops (cycles) and cannot be executed." },
        { status: 400, headers: rateLimitHeaders(activeRateLimit) }
      );
    }

    // Optionally save the workflow
    if (body.save && result.workflow) {
      if (!session.user?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
      });

      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const savedWorkflow = await prisma.workflow.create({
        data: {
          name: result.workflow.name,
          description: description,
          isActive: true,
          userId: user.id, // Assign ownership
        },
      });

      // Remap temporary step IDs to actual UUIDs for proper referential integrity
      const stepIdMapping: Record<string, string> = {};
      for (const step of result.workflow.steps) {
        stepIdMapping[step.id] = crypto.randomUUID();
      }

      const stepsToCreate = result.workflow.steps.map((step, i) => ({
        id: stepIdMapping[step.id] as string,
        workflowId: savedWorkflow.id,
        type: step.type,
        name: step.name,
        config: JSON.stringify(step.config),
        order: i,
        nextStepId: step.nextStepId ? stepIdMapping[step.nextStepId] : undefined,
        conditionTrueStepId: step.conditionTrueStepId ? stepIdMapping[step.conditionTrueStepId] : undefined,
        conditionFalseStepId: step.conditionFalseStepId ? stepIdMapping[step.conditionFalseStepId] : undefined,
      }));

      if (stepsToCreate.length > 0) {
        await prisma.workflowStep.createMany({
          data: stepsToCreate,
        });
      }

      return NextResponse.json({
        success: true,
        workflow: result.workflow,
        savedId: savedWorkflow.id,
        trigger: result.trigger,
      }, { headers: rateLimitHeaders(activeRateLimit) });
    }

    return NextResponse.json({
      success: true,
      workflow: result.workflow,
      trigger: result.trigger,
    }, { headers: rateLimitHeaders(activeRateLimit) });
  } catch (error) {
    logger.error({ err: error }, "NLP workflow error:");
    return NextResponse.json(
      { error: "Failed to create workflow" },
      { status: 500, headers: rateLimitHeaders(activeRateLimit) }
    );
  }
}

// GET /api/workflows/nlp/examples - Get example descriptions
async function GET_HANDLER() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    examples: NLP_EXAMPLES,
    tips: [
      "Start with a trigger: 'When...', 'Every...', 'Daily at...'",
      "Add actions: 'create a session', 'notify on Slack', 'wait 30 seconds'",
      "Use conditions: 'if successful...', 'if it fails...'",
      "Chain actions with 'and', 'then', or commas",
    ],
  });
}

export const POST = withErrorHandler(POST_HANDLER);

export const GET = withErrorHandler(GET_HANDLER);
