export const ACTIVITY_ORIGINATORS = ["user", "system", "bot", "unknown"] as const;

export type ActivityOriginator = (typeof ACTIVITY_ORIGINATORS)[number];

interface OriginatorSource {
  metadata?: string | null;
  userId?: string | null;
  user?: { id?: string | null } | null;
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

export function parseOriginatorFromMetadata(metadata?: string | null): ActivityOriginator | null {
  if (!metadata) return null;
  try {
    const parsed = JSON.parse(metadata) as { originator?: unknown };
    if (typeof parsed.originator === "string") {
      return normalizeOriginator(parsed.originator);
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveActivityOriginator({ metadata, userId, user }: OriginatorSource): ActivityOriginator {
  if (userId || user?.id) return "user";
  const originator = parseOriginatorFromMetadata(metadata);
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
