import { randomUUID } from "crypto";

import type { IntegrationWebhookProviderContract } from "@/modules/contracts/webhooks";
import { getServerJulesClientForUser, type JulesKeyVaultPrisma, type ServerJulesClient } from "@/modules/jules-bridge/server-key";

const ORCHESTRATOR_LABEL = "jules-orchestrator";

type SessionCreateData = {
  julesSessionId: string;
  julesSessionName?: string;
  title?: string;
  prompt: string;
  state: string;
  sourceId?: string;
  branch?: string;
  prUrl?: string;
  triggeredBy: string;
  triggerSource: string;
  triggerPayload: string;
};

type SessionRow = {
  id: string;
};

export interface CreateSessionFromEventPrisma extends JulesKeyVaultPrisma {
  session: {
    create(args: { data: SessionCreateData; select: { id: true } }): Promise<SessionRow>;
  };
  integrationEvent: {
    findUnique(args: {
      where: { id: string };
      select: { integration: { select: { userId: true } } };
    }): Promise<{ integration: { userId: string | null } } | null>;
    update(args: {
      where: { id: string };
      data: {
        sessionId?: string;
        status: "processed" | "ignored" | "failed";
        processedAt?: Date;
        error?: string;
      };
    }): Promise<unknown>;
  };
}

export type CreateSessionFromEventResult =
  | { action: "created"; sessionId: string; julesSessionName?: string; commentPosted: boolean }
  | { action: "stub"; sessionId: string; commentPosted: boolean }
  | { action: "skipped"; commentPosted: false }
  | { action: "failed"; error: string; commentPosted: boolean };

export interface CreateSessionFromIntegrationEventInput {
  prisma: CreateSessionFromEventPrisma;
  provider: IntegrationWebhookProviderContract;
  eventType: string;
  payload: Record<string, unknown>;
  eventId?: string;
  appUrl?: string;
  julesClient?: ServerJulesClient | null;
}

type SessionIntent = {
  title: string;
  prompt: string;
  source?: string;
  branch?: string;
  prUrl?: string;
  linearIssueId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function labelsFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((label) => {
      if (typeof label === "string") return label;
      if (isRecord(label)) return stringValue(label.name);
      return undefined;
    })
    .filter((label): label is string => Boolean(label));
}

function hasOrchestratorLabel(labels: readonly string[]): boolean {
  return labels.some((label) => label.toLowerCase() === ORCHESTRATOR_LABEL);
}

function githubIntent(eventType: string, payload: Record<string, unknown>): SessionIntent | null {
  const repository = isRecord(payload.repository) ? payload.repository : {};
  const repoFullName = stringValue(repository.full_name);
  const defaultBranch = stringValue(repository.default_branch);
  const label = isRecord(payload.label) ? stringValue(payload.label.name) : undefined;
  const issue = isRecord(payload.issue) ? payload.issue : isRecord(payload.pull_request) ? payload.pull_request : null;
  const issueLabels = labelsFrom(issue?.labels);
  const shouldHandle =
    label?.toLowerCase() === ORCHESTRATOR_LABEL || hasOrchestratorLabel(issueLabels);

  if (!shouldHandle) return null;

  const title = stringValue(issue?.title) ?? `GitHub ${eventType}`;
  const url = stringValue(issue?.html_url);
  const body = stringValue(issue?.body);
  const promptParts = [
    `GitHub event ${eventType} requested Jules Orchestrator follow-up for ${repoFullName ?? "an unknown repository"}.`,
    url ? `Link: ${url}` : undefined,
    body ? `Context:\n${body}` : undefined,
  ].filter(Boolean);

  return {
    title,
    prompt: promptParts.join("\n\n"),
    source: repoFullName ? `sources/github/${repoFullName}` : undefined,
    branch: defaultBranch,
    prUrl: url?.includes("/pull/") ? url : undefined,
  };
}

function linearIntent(payload: Record<string, unknown>): SessionIntent | null {
  const data = isRecord(payload.data) ? payload.data : payload;
  const labelNames = labelsFrom(data.labels);
  const state = isRecord(data.state) ? stringValue(data.state.name) : undefined;
  const statusTriggersJules = Boolean(state?.toLowerCase().includes("jules"));
  if (!hasOrchestratorLabel(labelNames) && !statusTriggersJules) return null;

  const identifier = stringValue(data.identifier);
  const title = stringValue(data.title) ?? identifier ?? "Linear issue";
  const url = stringValue(data.url);
  const description = stringValue(data.description);

  return {
    title: identifier ? `${identifier}: ${title}` : title,
    prompt: [
      `Linear issue ${identifier ?? title} requested Jules Orchestrator follow-up.`,
      state ? `Status: ${state}` : undefined,
      url ? `Link: ${url}` : undefined,
      description ? `Context:\n${description}` : undefined,
    ].filter(Boolean).join("\n\n"),
    linearIssueId: stringValue(data.id),
  };
}

function slackIntent(eventType: string, payload: Record<string, unknown>): SessionIntent | null {
  const event = isRecord(payload.event) ? payload.event : payload;
  const text = stringValue(event.text) ?? stringValue(payload.text);
  const command = stringValue(payload.command);
  const isAppMention = eventType === "event_callback.app_mention";
  const isSlashCommand = eventType.startsWith("slash_command.");
  if (!isAppMention && !isSlashCommand) return null;

  const channel = stringValue(event.channel) ?? stringValue(payload.channel_id);
  const user = stringValue(event.user) ?? stringValue(payload.user_id);
  return {
    title: command ? `Slack ${command}` : "Slack app mention",
    prompt: [
      "Slack requested Jules Orchestrator follow-up.",
      channel ? `Channel: ${channel}` : undefined,
      user ? `User: ${user}` : undefined,
      text ? `Request:\n${text}` : undefined,
    ].filter(Boolean).join("\n\n"),
  };
}

function buildIntent(
  provider: IntegrationWebhookProviderContract,
  eventType: string,
  payload: Record<string, unknown>,
): SessionIntent | null {
  switch (provider) {
    case "github":
      return githubIntent(eventType, payload);
    case "linear":
      return linearIntent(payload);
    case "slack":
      return slackIntent(eventType, payload);
    default: {
      const _exhaustive: never = provider;
      return _exhaustive;
    }
  }
}

function stubJulesSessionId(provider: IntegrationWebhookProviderContract, eventId: string | undefined) {
  return `stub:${provider}:${eventId ?? randomUUID()}`;
}

async function markEvent(
  prisma: CreateSessionFromEventPrisma,
  eventId: string | undefined,
  data: Parameters<CreateSessionFromEventPrisma["integrationEvent"]["update"]>[0]["data"],
) {
  if (!eventId) return;
  await prisma.integrationEvent.update({
    where: { id: eventId },
    data,
  });
}

async function postLinearComment(issueId: string | undefined, appUrl: string | undefined): Promise<boolean> {
  const token = process.env.LINEAR_API_KEY?.trim();
  if (!token || !issueId) return false;

  const body = JSON.stringify({
    query: `mutation CommentCreate($input: CommentCreateInput!) {
      commentCreate(input: $input) { success }
    }`,
    variables: {
      input: {
        issueId,
        body: `Jules Orchestrator queued a session stub${appUrl ? `: ${appUrl}/inbox` : "."}`,
      },
    },
  });

  const response = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: {
      Authorization: token,
      "Content-Type": "application/json",
    },
    body,
  });
  return response.ok;
}

async function resolveEventOwnerUserId(
  prisma: CreateSessionFromEventPrisma,
  eventId: string | undefined,
): Promise<string | null> {
  if (!eventId) return null;
  const event = await prisma.integrationEvent.findUnique({
    where: { id: eventId },
    select: { integration: { select: { userId: true } } },
  });
  return event?.integration.userId ?? null;
}

export async function createSessionFromIntegrationEvent({
  prisma,
  provider,
  eventType,
  payload,
  eventId,
  appUrl,
  julesClient,
}: CreateSessionFromIntegrationEventInput): Promise<CreateSessionFromEventResult> {
  const intent = buildIntent(provider, eventType, payload);
  if (!intent) {
    await markEvent(prisma, eventId, { status: "ignored", processedAt: new Date() });
    return { action: "skipped", commentPosted: false };
  }

  let commentPosted = false;
  try {
    const triggerPayload = JSON.stringify({ provider, eventType, payload });
    const canCreateJules = process.env.USE_JULES_CREATE === "true";
    const ownerUserId = await resolveEventOwnerUserId(prisma, eventId);
    const client = julesClient ?? (canCreateJules ? await getServerJulesClientForUser(prisma, ownerUserId) : null);

    if (canCreateJules && client && intent.source) {
      const julesSession = await client.createSession({
        title: intent.title,
        prompt: intent.prompt,
        sourceContext: {
          source: intent.source,
          githubRepoContext: intent.branch ? { startingBranch: intent.branch } : undefined,
        },
        requirePlanApproval: true,
      });
      const local = await prisma.session.create({
        data: {
          julesSessionId: julesSession.id ?? julesSession.name,
          julesSessionName: julesSession.name,
          title: julesSession.title ?? intent.title,
          prompt: julesSession.prompt ?? intent.prompt,
          state: julesSession.state,
          sourceId: intent.source,
          branch: intent.branch,
          prUrl: intent.prUrl,
          triggeredBy: "integration",
          triggerSource: `${provider}:${eventType}`,
          triggerPayload,
        },
        select: { id: true },
      });
      await markEvent(prisma, eventId, {
        sessionId: local.id,
        status: "processed",
        processedAt: new Date(),
      });
      if (provider === "linear") {
        commentPosted = await postLinearComment(intent.linearIssueId, appUrl);
      }
      return {
        action: "created",
        sessionId: local.id,
        julesSessionName: julesSession.name,
        commentPosted,
      };
    }

    const local = await prisma.session.create({
      data: {
        julesSessionId: stubJulesSessionId(provider, eventId),
        title: intent.title,
        prompt: intent.prompt,
        state: "QUEUED",
        sourceId: intent.source,
        branch: intent.branch,
        prUrl: intent.prUrl,
        triggeredBy: "integration",
        triggerSource: `${provider}:${eventType}`,
        triggerPayload,
      },
      select: { id: true },
    });
    await markEvent(prisma, eventId, {
      sessionId: local.id,
      status: "processed",
      processedAt: new Date(),
    });
    if (provider === "linear") {
      commentPosted = await postLinearComment(intent.linearIssueId, appUrl);
    }
    return { action: "stub", sessionId: local.id, commentPosted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown integration session error";
    await markEvent(prisma, eventId, {
      status: "failed",
      processedAt: new Date(),
      error: message,
    });
    return { action: "failed", error: message, commentPosted };
  }
}
