import { z } from "zod";

export const WebhookEventTypeSchema = z.enum([
  "jules.session.created",
  "jules.session.updated",
  "automation.run.requested",
]);

export const WebhookEnvelopeSchema = z.object({
  id: z.string().min(1),
  type: WebhookEventTypeSchema,
  occurredAt: z.string().datetime(),
  payload: z.record(z.string(), z.unknown()),
});

export type WebhookEventTypeContract = z.infer<typeof WebhookEventTypeSchema>;
export type WebhookEnvelopeContract = z.infer<typeof WebhookEnvelopeSchema>;
