const ACTIVITY_ORIGINATORS = ["user", "system", "bot", "unknown"] as const;

export type ActivityOriginator = (typeof ACTIVITY_ORIGINATORS)[number];
interface ActivityEnrichment {
  originator: ActivityOriginator;
  parsedMetadata: Record<string, unknown>;
  timestamp: number;
}

interface OriginatorSource {
  metadata?: string | null;
  userId?: string | null;
  user?: { id?: string | null } | null;
  parsedMetadata?: Record<string, unknown>;
}

const ORIGINATOR_LABELS: Record<ActivityOriginator, string> = {
  user: "User",
  system: "System",
  bot: "Bot",
  unknown: "Unknown",
};

export function getOriginatorLabel(originator: ActivityOriginator): string {
  return ORIGINATOR_LABELS[originator];
}

export function normalizeOriginator(value: string): ActivityOriginator {
  const normalized = value.toLowerCase();
  if (normalized === "user" || normalized === "system" || normalized === "bot") {
    return normalized;
  }
  return "unknown";
}

export function parseOriginatorFromMetadata(
  metadataOrParsed?: string | Record<string, unknown> | null,
): ActivityOriginator | null {
  if (!metadataOrParsed) return null;

  let parsed: { originator?: unknown };

  if (typeof metadataOrParsed === "string") {
    try {
      parsed = JSON.parse(metadataOrParsed) as { originator?: unknown };
    } catch {
      return null;
    }
  } else {
    parsed = metadataOrParsed;
  }

  if (parsed && typeof parsed === "object" && typeof parsed.originator === "string") {
    return normalizeOriginator(parsed.originator);
  }
  return null;
}

export function resolveActivityOriginator({
  metadata,
  userId,
  user,
  parsedMetadata,
}: OriginatorSource): ActivityOriginator {
  if (userId || user?.id || user) return "user";

  // Use parsed metadata if available, otherwise fall back to parsing the metadata string
  const originator = parseOriginatorFromMetadata(parsedMetadata ?? metadata);
  return originator ?? "system";
}

export function filterActivitiesByOriginators<T extends { originator: ActivityOriginator }>(
  activities: T[],
  originators: ActivityOriginator[]
): T[] {
  if (originators.length === 0) return activities;
  const originatorSet = new Set(originators);
  return activities.filter((activity) => originatorSet.has(activity.originator));
}

export function parseActivityMetadata(metadata: string | null): Record<string, unknown> {
  if (!metadata) return {};
  try {
    const parsed = JSON.parse(metadata);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function enrichActivities<
  T extends {
    id: string;
    metadata: string | null;
    createdAt: string;
    user?: { id?: string | null } | null;
  },
>(activities: T[] | undefined, cache?: Map<string, ActivityEnrichment>): Array<T & ActivityEnrichment> {
  if (!activities) return [];

  return activities.map((activity) => {
    const cached = cache?.get(activity.id);
    if (cached) return { ...activity, ...cached };

    const parsedMetadata = parseActivityMetadata(activity.metadata);
    const originator = resolveActivityOriginator({
      metadata: activity.metadata,
      user: activity.user,
      parsedMetadata,
    });
    const timestamp = new Date(activity.createdAt).getTime();
    const enriched: ActivityEnrichment = { originator, parsedMetadata, timestamp };
    cache?.set(activity.id, enriched);

    return { ...activity, ...enriched };
  });
}
