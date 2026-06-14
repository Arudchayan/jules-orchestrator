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

// Type exports
export type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;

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
