import { z } from "zod";

export const IntegrationWebhookProviderSchema = z.enum(["slack", "github", "linear"]);
export type IntegrationWebhookProviderContract = z.infer<typeof IntegrationWebhookProviderSchema>;
