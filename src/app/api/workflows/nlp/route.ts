// Natural Language Workflow API
import { NextRequest, NextResponse } from "next/server";
import { createWorkflowFromDescription, NLP_EXAMPLES } from "@/lib/workflow-nlp";
import prisma from "@/lib/db";
import { auth } from "@/auth";

// POST /api/workflows/nlp - Create workflow from natural language
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, description } = body;

    if (!description) {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400 }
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
        { status: 400 }
      );
    }

    // Optionally save the workflow
    if (body.save && result.workflow) {
      const savedWorkflow = await prisma.workflow.create({
        data: {
          name: result.workflow.name,
          description: description,
          isActive: true,
        },
      });

      // Create steps
      for (let i = 0; i < result.workflow.steps.length; i++) {
        const step = result.workflow.steps[i];
        await prisma.workflowStep.create({
          data: {
            workflowId: savedWorkflow.id,
            type: step.type,
            name: step.name,
            config: JSON.stringify(step.config),
            order: i,
            nextStepId: step.nextStepId,
            conditionTrueStepId: step.conditionTrueStepId,
            conditionFalseStepId: step.conditionFalseStepId,
          },
        });
      }

      return NextResponse.json({
        success: true,
        workflow: result.workflow,
        savedId: savedWorkflow.id,
        trigger: result.trigger,
      });
    }

    return NextResponse.json({
      success: true,
      workflow: result.workflow,
      trigger: result.trigger,
    });
  } catch (error) {
    console.error("NLP workflow error:", error);
    return NextResponse.json(
      { error: "Failed to create workflow" },
      { status: 500 }
    );
  }
}

// GET /api/workflows/nlp/examples - Get example descriptions
export async function GET() {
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
