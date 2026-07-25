import { z } from "zod";

export const AutomationTriggerSchema = z.enum(["manual", "schedule", "webhook"]);

export const AutomationRunRequestSchema = z.object({
  workflowId: z.string().min(1),
  trigger: AutomationTriggerSchema,
  payload: z.record(z.string(), z.unknown()).default({}),
});

export type AutomationTriggerContract = z.infer<typeof AutomationTriggerSchema>;
export type AutomationRunRequestContract = z.infer<typeof AutomationRunRequestSchema>;
