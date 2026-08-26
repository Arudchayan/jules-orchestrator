import { z } from "zod";

export const AutomationTriggerSchema = z.enum(["manual", "schedule", "webhook"]);
export const AutomationWorkflowStepTypeSchema = z.enum([
  "create_session",
  "wait_state",
  "notify",
  "condition",
  "approval",
]);

export const AutomationWorkflowStepInputSchema = z.object({
  id: z.string().min(1).optional(),
  type: AutomationWorkflowStepTypeSchema,
  name: z.string().min(1).nullable().optional(),
  config: z.record(z.string(), z.unknown()).default({}),
  order: z.number().int().nonnegative().optional(),
  nextStepId: z.string().min(1).nullable().optional(),
  conditionTrueStepId: z.string().min(1).nullable().optional(),
  conditionFalseStepId: z.string().min(1).nullable().optional(),
  parallelGroupId: z.string().min(1).nullable().optional(),
  waitForAll: z.boolean().optional(),
});

export const AutomationWorkflowCreateRequestSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
  steps: z.array(AutomationWorkflowStepInputSchema).default([]),
});

export const AutomationWorkflowUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    description: z.string().trim().nullable().optional(),
    isActive: z.boolean().optional(),
    steps: z.array(AutomationWorkflowStepInputSchema).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one workflow field is required.",
  });

export const AutomationRunRequestSchema = z.object({
  workflowId: z.string().min(1),
  trigger: AutomationTriggerSchema,
  payload: z.record(z.string(), z.unknown()).default({}),
  idempotencyKey: z.string().trim().min(1).optional(),
});

export const AutomationRunCreateRequestSchema = z.object({
  trigger: AutomationTriggerSchema.default("manual"),
  payload: z.record(z.string(), z.unknown()).default({}),
  idempotencyKey: z.string().trim().min(1).optional(),
});

export const AutomationDryRunRequestSchema = z.object({
  payload: z.record(z.string(), z.unknown()).default({}),
});

export const AutomationRunCancelRequestSchema = z.object({
  reason: z.string().trim().min(1).optional(),
});

export const AutomationRunApproveRequestSchema = z.object({
  decision: z.enum(["approve", "reject"]).default("approve"),
  note: z.string().trim().min(1).optional(),
});

export type AutomationTriggerContract = z.infer<typeof AutomationTriggerSchema>;
export type AutomationWorkflowStepTypeContract = z.infer<typeof AutomationWorkflowStepTypeSchema>;
export type AutomationWorkflowStepInputContract = z.infer<typeof AutomationWorkflowStepInputSchema>;
export type AutomationWorkflowCreateRequestContract = z.infer<typeof AutomationWorkflowCreateRequestSchema>;
export type AutomationWorkflowUpdateRequestContract = z.infer<typeof AutomationWorkflowUpdateRequestSchema>;
export type AutomationRunRequestContract = z.infer<typeof AutomationRunRequestSchema>;
export type AutomationRunCreateRequestContract = z.infer<typeof AutomationRunCreateRequestSchema>;
export type AutomationRunCancelRequestContract = z.infer<typeof AutomationRunCancelRequestSchema>;
export type AutomationRunApproveRequestContract = z.infer<typeof AutomationRunApproveRequestSchema>;
export type AutomationDryRunRequestContract = z.infer<typeof AutomationDryRunRequestSchema>;
