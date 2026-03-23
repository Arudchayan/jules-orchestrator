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

// Incident schemas
export const createIncidentSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  description: z.string().max(2000, "Description too long").optional(),
  status: z.string().min(1, "Status is required"),
  severity: z.string().min(1, "Severity is required"),
  startedAt: z.string().datetime().optional(),
});

export const createIncidentTimelineEventSchema = z.object({
  type: z.string().min(1, "Type is required"),
  summary: z.string().min(1, "Summary is required").max(300, "Summary too long"),
  details: z.string().max(4000, "Details too long").optional(),
  occurredAt: z.string().datetime().optional(),
});

// Approval schemas
const approvalActionSchema = z.object({
  comment: z.string().max(1000).optional(),
});

// Workflow NLP schema
const workflowNlpSchema = z.object({
  prompt: z.string().min(1, "Prompt is required").max(5000, "Prompt too long"),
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

// Health check schema
const healthQuerySchema = z.object({
  repo: z.string().optional(),
  owner: z.string().optional(),
});

const createHealthSchema = z.object({
  repoOwner: z.string().min(1),
  repoName: z.string().min(1),
  branch: z.string().default("main"),
  healthScore: z.number().min(0).max(100).optional(),
  techDebtScore: z.number().optional(),
  testCoverage: z.number().min(0).max(100).optional(),
  lintErrors: z.number().min(0).optional(),
  typeErrors: z.number().min(0).optional(),
  todoCount: z.number().min(0).optional(),
  complexityScore: z.number().optional(),
});

// Type exports
type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;
type CreateActivityInput = z.infer<typeof createActivitySchema>;
type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
type CreateIncidentTimelineEventInput = z.infer<typeof createIncidentTimelineEventSchema>;
type ApprovalActionInput = z.infer<typeof approvalActionSchema>;
type WorkflowNlpInput = z.infer<typeof workflowNlpSchema>;
type CreateScheduledJobInput = z.infer<typeof createScheduledJobSchema>;
type UpdateScheduledJobInput = z.infer<typeof updateScheduledJobSchema>;
type PaginationInput = z.infer<typeof paginationSchema>;
type HealthQueryInput = z.infer<typeof healthQuerySchema>;
type CreateHealthInput = z.infer<typeof createHealthSchema>;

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
