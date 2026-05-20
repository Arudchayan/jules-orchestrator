// Zod validation schemas for API routes
import { z } from "zod";

// Integration schemas
const integrationTypeSchema = z.enum([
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
]);

export const createIntegrationSchema = z.object({
  type: integrationTypeSchema,
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  config: z.record(z.string(), z.unknown()),
});

export const updateIntegrationSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

// Webhook schemas
export const createWebhookSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  workflowId: z.string().optional(),
});

const updateWebhookSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  workflowId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

// Activity schemas
export const createActivitySchema = z.object({
  type: z.string().min(1, "Type is required"),
  action: z.string().min(1, "Action is required"),
  entityType: z.string().min(1, "Entity type is required"),
  entityId: z.string().min(1, "Entity ID is required"),
  metadata: z.record(z.string(), z.unknown()).optional(),
  sessionId: z.string().optional(),
});

// Scheduled job schemas
export const createScheduledJobSchema = z.object({
  workflowId: z.string().min(1, "Workflow ID is required"),
  cron: z.string().min(1, "Cron expression is required"),
  timezone: z.string().default("UTC"),
  enabled: z.boolean().default(true),
});

export const updateScheduledJobSchema = z.object({
  workflowId: z.string().min(1, "Workflow ID is required").optional(),
  cron: z.string().min(1).optional(),
  timezone: z.string().optional(),
  enabled: z.boolean().optional(),
});

// Pagination schemas
export const paginationSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),
});

// Type exports
type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;
type CreateActivityInput = z.infer<typeof createActivitySchema>;
type CreateScheduledJobInput = z.infer<typeof createScheduledJobSchema>;
type UpdateScheduledJobInput = z.infer<typeof updateScheduledJobSchema>;
type PaginationInput = z.infer<typeof paginationSchema>;

// Validation helper
export function validateBody<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors = result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
  return { success: false, error: errors };
}

// Query params validation helper
export function validateQuery<T>(schema: z.ZodSchema<T>, params: URLSearchParams): { success: true; data: T } | { success: false; error: string } {
  const obj: Record<string, string> = {};
  params.forEach((value, key) => {
    obj[key] = value;
  });
  return validateBody(schema, obj);
}

// Runbook schemas
export const createRunbookSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500, "Description too long").optional().nullable(),
  steps: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      detail: z.string().optional().nullable(),
    })
  ).default([]),
  alertIds: z.array(z.string()).default([]),
  scheduleIds: z.array(z.string()).default([]),
});

export const updateRunbookSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  description: z.string().max(500, "Description too long").optional().nullable(),
  steps: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      detail: z.string().optional().nullable(),
    })
  ).optional(),
  alertIds: z.array(z.string()).optional(),
  scheduleIds: z.array(z.string()).optional(),
});

// Custom Skill schemas
export const createCustomSkillSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().min(1, "Description is required").max(500, "Description too long"),
  code: z.string().min(1, "Code is required"),
  isEnabled: z.boolean().default(true),
});

export const updateCustomSkillSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  description: z.string().min(1, "Description is required").max(500, "Description too long").optional(),
  code: z.string().min(1, "Code is required").optional(),
  isEnabled: z.boolean().optional(),
});

// Alert Rule schemas
export const createAlertRuleSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  enabled: z.boolean().default(true),
  conditions: z.array(
    z.object({
      id: z.string().min(1),
      field: z.string().min(1),
      operator: z.enum(["equals", "not_equals", "contains", "greater_than", "less_than"]),
      value: z.string(),
    })
  ).default([]),
  channels: z.array(z.string()).default([]),
  message: z.string().max(1000).optional().nullable(),
  escalations: z.array(
    z.object({
      id: z.string().min(1),
      delayMinutes: z.number().min(0),
      channels: z.array(z.string()),
      message: z.string().optional().nullable(),
    })
  ).default([]),
});

export const updateAlertRuleSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  enabled: z.boolean().optional(),
  conditions: z.array(
    z.object({
      id: z.string().min(1),
      field: z.string().min(1),
      operator: z.enum(["equals", "not_equals", "contains", "greater_than", "less_than"]),
      value: z.string(),
    })
  ).optional(),
  channels: z.array(z.string()).optional(),
  message: z.string().max(1000).optional().nullable(),
  escalations: z.array(
    z.object({
      id: z.string().min(1),
      delayMinutes: z.number().min(0),
      channels: z.array(z.string()),
      message: z.string().optional().nullable(),
    })
  ).optional(),
});

// Agent Group schemas
export const createAgentGroupSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500, "Description too long").optional().nullable(),
  framework: z.enum(["LangGraph", "CrewAI", "AutoGen", "Custom"]),
  capabilities: z.array(z.string()).default([]),
  endpoint: z.string().url("Must be a valid URL"),
});

export const updateAgentGroupSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
  description: z.string().max(500, "Description too long").optional().nullable(),
  framework: z.enum(["LangGraph", "CrewAI", "AutoGen", "Custom"]).optional(),
  capabilities: z.array(z.string()).optional(),
  endpoint: z.string().url("Must be a valid URL").optional(),
});

