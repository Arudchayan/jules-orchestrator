import { z } from "zod";

export const InboxColumnIdSchema = z.enum([
  "queued",
  "planning",
  "needs-input",
  "in-progress",
  "completed",
  "failed",
]);

export const InboxCardSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  title: z.string().min(1).optional(),
  prompt: z.string(),
  state: z.string().min(1),
  column: InboxColumnIdSchema,
  updatedAt: z.string().datetime().optional(),
});

export type InboxColumnIdContract = z.infer<typeof InboxColumnIdSchema>;
export type InboxCardContract = z.infer<typeof InboxCardSchema>;
