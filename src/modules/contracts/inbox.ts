import { z } from "zod";

export const InboxColumnIdSchema = z.enum([
  "needs_you",
  "running",
  "review",
  "done",
]);

export const InboxCardSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).optional(),
  prompt: z.string(),
  state: z.string().min(1),
  column: InboxColumnIdSchema,
  updatedAtMs: z.number().int().nonnegative(),
  source: z.string().nullable().optional(),
  url: z.string().url().nullable().optional(),
  hasPullRequest: z.boolean().default(false),
  isFailed: z.boolean().default(false),
  triageScore: z.number().nullable().optional(),
  claimedBy: z.string().nullable().optional(),
  claimedAt: z.string().nullable().optional(),
});

export const InboxCardsResponseSchema = z.object({
  ok: z.boolean(),
  configured: z.boolean(),
  snapshotAvailable: z.boolean(),
  cards: z.array(InboxCardSchema),
  message: z.string().optional(),
  nextCursor: z.string().nullable().optional(),
});

export const InboxClaimRequestSchema = z.object({
  sessionId: z.string().trim().min(1),
});

export type InboxColumnIdContract = z.infer<typeof InboxColumnIdSchema>;
export type InboxCardContract = z.infer<typeof InboxCardSchema>;
export type InboxCardsResponseContract = z.infer<typeof InboxCardsResponseSchema>;
export type InboxClaimRequestContract = z.infer<typeof InboxClaimRequestSchema>;
