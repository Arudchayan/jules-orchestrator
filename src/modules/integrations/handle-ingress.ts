import type { IntegrationWebhookProviderContract } from "@/modules/contracts/webhooks";

import { buildIngressDeepLink } from "./deep-link";

type IntegrationType = "slack" | "github_actions" | "linear";

interface IntegrationRow {
  id: string;
  type: string;
}

interface CreatedRow {
  id: string;
}

export interface IntegrationIngressPrisma {
  integration: {
    findFirst(args: {
      where: { id?: string; type: IntegrationType; isActive: true };
      select: { id: true; type: true };
      orderBy: { createdAt: "desc" };
    }): Promise<IntegrationRow | null>;
  };
  integrationEvent: {
    create(args: {
      data: {
        integrationId: string;
        eventType: string;
        payload: string;
        status: "received";
      };
      select: { id: true };
    }): Promise<CreatedRow>;
  };
  operatorEvent: {
    create(args: {
      data: {
        type: string;
        payload: string;
      };
      select: { id: true };
    }): Promise<CreatedRow>;
  };
}

export type IntegrationIngressPersistence = "integrationEvent" | "operatorEvent" | "none";

export interface HandleIntegrationIngressInput {
  prisma: IntegrationIngressPrisma;
  provider: IntegrationWebhookProviderContract;
  eventType: string;
  payload: Record<string, unknown>;
  integrationId?: string;
  appUrl?: string;
}

export interface HandleIntegrationIngressResult {
  ok: true;
  persisted: IntegrationIngressPersistence;
  eventId?: string;
  integrationId?: string;
  deepLink?: string;
  error?: string;
}

const PROVIDER_TO_INTEGRATION_TYPE: Record<IntegrationWebhookProviderContract, IntegrationType> = {
  slack: "slack",
  github: "github_actions",
  linear: "linear",
};

function serializeIngress(input: {
  provider: IntegrationWebhookProviderContract;
  eventType: string;
  payload: Record<string, unknown>;
}): string {
  return JSON.stringify(input);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown persistence error";
}

export async function handleIntegrationIngress({
  prisma,
  provider,
  eventType,
  payload,
  integrationId,
  appUrl,
}: HandleIntegrationIngressInput): Promise<HandleIntegrationIngressResult> {
  const integrationType = PROVIDER_TO_INTEGRATION_TYPE[provider];
  const serializedPayload = serializeIngress({ provider, eventType, payload });
  const deepLink = buildIngressDeepLink({ appUrl, provider, payload });

  try {
    const integration = await prisma.integration.findFirst({
      where: {
        ...(integrationId ? { id: integrationId } : {}),
        type: integrationType,
        isActive: true,
      },
      select: { id: true, type: true },
      orderBy: { createdAt: "desc" },
    });

    if (integration) {
      const event = await prisma.integrationEvent.create({
        data: {
          integrationId: integration.id,
          eventType,
          payload: serializedPayload,
          status: "received",
        },
        select: { id: true },
      });

      return {
        ok: true,
        persisted: "integrationEvent",
        eventId: event.id,
        integrationId: integration.id,
        deepLink,
      };
    }

    const event = await prisma.operatorEvent.create({
      data: {
        type: `integration.webhook.${provider}.${eventType}`,
        payload: serializedPayload,
      },
      select: { id: true },
    });

    return {
      ok: true,
      persisted: "operatorEvent",
      eventId: event.id,
      integrationId: undefined,
      deepLink,
    };
  } catch (error) {
    return {
      ok: true,
      persisted: "none",
      eventId: undefined,
      integrationId: undefined,
      deepLink,
      error: errorMessage(error),
    };
  }
}
