import type { Prisma } from "@prisma/client";

import { buildWorkflowStepCreateData } from "./api-helpers";
import type { AutomationWorkflowStepTypeContract } from "@/modules/contracts/automation";

export type LocalWorkflowStep = {
  id?: string;
  name?: string;
  type: string;
  config?: Record<string, unknown>;
  nextStepId?: string;
  conditionTrueStepId?: string;
  conditionFalseStepId?: string;
};

export type LocalWorkflow = {
  id?: string;
  name: string;
  description?: string;
  steps?: LocalWorkflowStep[];
  layoutJson?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LocalWorkflowMigrationOptions = {
  userId?: string;
  teamId?: string;
  isActive?: boolean;
};

function parseValidDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function normalizeLocalStepType(type: string): AutomationWorkflowStepTypeContract {
  if (type === "session") return "create_session";
  if (type === "delay") return "wait_state";
  if (type === "notification") return "notify";
  if (type === "condition") return "condition";
  if (type === "create_session" || type === "wait_state" || type === "notify") return type;
  return "create_session";
}

export function migrateLocalWorkflowToPrismaCreateInput(
  workflow: LocalWorkflow,
  options: LocalWorkflowMigrationOptions = {},
): Prisma.WorkflowCreateInput {
  const data: Prisma.WorkflowCreateInput = {
    id: workflow.id,
    name: workflow.name,
    description: workflow.description ?? null,
    isActive: options.isActive ?? true,
    steps: {
      create: (workflow.steps ?? []).map((step, index) =>
        buildWorkflowStepCreateData(
          {
            id: step.id,
            name: step.name,
            type: normalizeLocalStepType(step.type),
            config: step.config ?? {},
            nextStepId: step.nextStepId,
            conditionTrueStepId: step.conditionTrueStepId,
            conditionFalseStepId: step.conditionFalseStepId,
          },
          index,
        ),
      ),
    },
  };

  const createdAt = parseValidDate(workflow.createdAt);
  if (createdAt) data.createdAt = createdAt;

  const updatedAt = parseValidDate(workflow.updatedAt);
  if (updatedAt) data.updatedAt = updatedAt;

  if (options.userId) {
    data.user = { connect: { id: options.userId } };
  }

  if (options.teamId) {
    data.team = { connect: { id: options.teamId } };
  }

  return data;
}

export function migrateLocalWorkflowsToPrismaCreateInputs(
  workflows: LocalWorkflow[],
  options: LocalWorkflowMigrationOptions = {},
): Prisma.WorkflowCreateInput[] {
  return workflows.map((workflow) => migrateLocalWorkflowToPrismaCreateInput(workflow, options));
}
