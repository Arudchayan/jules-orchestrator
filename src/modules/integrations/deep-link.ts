import type { IntegrationWebhookProviderContract } from "@/modules/contracts/webhooks";

function normalizeAppUrl(appUrl: string | null | undefined): string | undefined {
  const trimmed = appUrl?.trim();
  if (!trimmed) return undefined;

  try {
    const url = new URL(trimmed);
    const pathname = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    return `${url.origin}${pathname}`;
  } catch {
    return undefined;
  }
}

export function buildInboxDeepLink(
  appUrl: string | null | undefined,
  source?: IntegrationWebhookProviderContract,
): string | undefined {
  const baseUrl = normalizeAppUrl(appUrl);
  if (!baseUrl) return undefined;

  const params = source ? `?source=${encodeURIComponent(source)}` : "";
  return `${baseUrl}/inbox${params}`;
}

export function buildSessionDeepLink(
  appUrl: string | null | undefined,
  sessionId: string,
): string | undefined {
  const baseUrl = normalizeAppUrl(appUrl);
  if (!baseUrl) return undefined;

  return `${baseUrl}/sessions/${encodeURIComponent(sessionId)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findSessionId(value: unknown, depth = 0): string | undefined {
  if (!isRecord(value) || depth > 4) return undefined;

  for (const key of ["sessionId", "julesSessionId", "session_id"]) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }

  const session = value.session;
  if (isRecord(session) && typeof session.id === "string" && session.id.trim()) {
    return session.id.trim();
  }

  for (const child of Object.values(value)) {
    const found = findSessionId(child, depth + 1);
    if (found) return found;
  }

  return undefined;
}

export function buildIngressDeepLink({
  appUrl,
  provider,
  payload,
}: {
  appUrl: string | null | undefined;
  provider: IntegrationWebhookProviderContract;
  payload: unknown;
}): string | undefined {
  const sessionId = findSessionId(payload);
  if (sessionId) return buildSessionDeepLink(appUrl, sessionId);

  return buildInboxDeepLink(appUrl, provider);
}
