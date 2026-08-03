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

export const IntegrationWebhookProviderSchema = z.enum(["slack", "github", "linear"]);

export const IntegrationWebhookIngressSchema = z.object({
  provider: IntegrationWebhookProviderSchema,
  eventType: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
});

export type WebhookEventTypeContract = z.infer<typeof WebhookEventTypeSchema>;
export type WebhookEnvelopeContract = z.infer<typeof WebhookEnvelopeSchema>;
export type IntegrationWebhookProviderContract = z.infer<typeof IntegrationWebhookProviderSchema>;
export type IntegrationWebhookIngressContract = z.infer<typeof IntegrationWebhookIngressSchema>;
