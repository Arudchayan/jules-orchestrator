import { z } from "zod"

import { AutomationWorkflowStepInputSchema } from "@/modules/contracts/automation"
import type { AutomationWorkflowStepInputContract } from "@/modules/contracts/automation"

export const WORKFLOW_DOCUMENT_SCHEMA = "workflow/v1"

export type WorkflowDocumentInput = {
  name: string
  description?: string | null
  steps: AutomationWorkflowStepInputContract[]
}

export type WorkflowDocument = {
  schema: typeof WORKFLOW_DOCUMENT_SCHEMA
  workflow: {
    name: string
    description?: string | null
    steps: AutomationWorkflowStepInputContract[]
  }
}

const WorkflowDocumentSchema = z.object({
  schema: z.literal(WORKFLOW_DOCUMENT_SCHEMA),
  workflow: z.object({
    name: z.string().trim().min(1),
    description: z.string().nullable().optional(),
    steps: z.array(
      AutomationWorkflowStepInputSchema.or(
        z.object({
          id: z.string().min(1).optional(),
          type: z.string().min(1),
          name: z.string().min(1).nullable().optional(),
          config: z.record(z.string(), z.unknown()).default({}),
          order: z.number().int().nonnegative().optional(),
          nextStepId: z.string().min(1).nullable().optional(),
          conditionTrueStepId: z.string().min(1).nullable().optional(),
          conditionFalseStepId: z.string().min(1).nullable().optional(),
        }),
      ),
    ),
  }),
})

function toWorkflowDocument(input: WorkflowDocumentInput): WorkflowDocument {
  return {
    schema: WORKFLOW_DOCUMENT_SCHEMA,
    workflow: {
      name: input.name.trim(),
      ...(input.description !== undefined ? { description: input.description } : {}),
      steps: input.steps,
    },
  }
}

function parseWorkflowDocument(raw: string): WorkflowDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error("Workflow document must be valid JSON")
  }

  const candidate = parsed as { schema?: unknown }
  if (candidate.schema !== WORKFLOW_DOCUMENT_SCHEMA) {
    throw new Error("Unsupported workflow document schema")
  }

  return WorkflowDocumentSchema.parse(parsed) as WorkflowDocument
}

export function serializeWorkflowDocument(input: WorkflowDocumentInput): string {
  return JSON.stringify(toWorkflowDocument(input), null, 2)
}

export function deserializeWorkflowDocument(raw: string): WorkflowDocumentInput {
  const document = parseWorkflowDocument(raw)
  return {
    name: document.workflow.name,
    description: document.workflow.description ?? null,
    steps: document.workflow.steps,
  }
}

export function workflowDocumentFileName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

  return `${slug || "workflow"}.yaml`
}
