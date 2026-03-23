/**
 * Feature flags: disable UI entry points and block matching page/API routes.
 *
 * **Built-in defaults:** `BUILTIN_DISABLED_FEATURES` is merged with env so unfinished
 * areas stay off until you opt in via `NEXT_PUBLIC_FEATURES_ENABLED` (comma-separated
 * keys to force on).
 *
 * Optional env:
 * - `NEXT_PUBLIC_FEATURES_DISABLED` — extra keys to disable
 * - `NEXT_PUBLIC_FEATURES_ENABLED` — subtract from the effective disabled set (opt-in)
 */

export const FEATURE_KEYS = [
  "activity",
  "analytics",
  "health",
  "sessions",
  "workflows",
  "runbooks",
  "scheduler",
  "incidents",
  "audit",
  "search",
  "templates",
  "integrations",
  "alerts",
  "sources",
  "models",
  "memory",
  "skills",
  "webhooks",
  "approvals",
] as const;

/**
 * Disabled by default until wired to real data or product-ready.
 * Remove a key from this list or set `NEXT_PUBLIC_FEATURES_ENABLED=thatkey` to expose it.
 */
export const BUILTIN_DISABLED_FEATURES: readonly FeatureKey[] = ["memory"];

export type FeatureKey = (typeof FEATURE_KEYS)[number];

const KEY_SET = new Set<string>(FEATURE_KEYS);

/** Parse comma-separated feature keys (for tests and tooling). */
export function parseFeaturesDisabledList(raw: string | undefined): Set<FeatureKey> {
  const out = new Set<FeatureKey>();
  if (!raw?.trim()) return out;
  for (const part of raw.split(",")) {
    const key = part.trim().toLowerCase();
    if (KEY_SET.has(key)) out.add(key as FeatureKey);
  }
  return out;
}

/** Keys listed here are removed from the effective disabled set (opt-in overrides). */
export function parseFeaturesEnabledList(raw: string | undefined): Set<FeatureKey> {
  return parseFeaturesDisabledList(raw);
}

/**
 * Effective disabled set: built-in + env disabled − env enabled.
 * Server / middleware / client: Edge-safe (reads `process.env` at call time).
 */
export function getDisabledFeatures(): Set<FeatureKey> {
  const out = new Set<FeatureKey>(BUILTIN_DISABLED_FEATURES);
  for (const k of parseFeaturesDisabledList(process.env.NEXT_PUBLIC_FEATURES_DISABLED)) {
    out.add(k);
  }
  for (const k of parseFeaturesEnabledList(process.env.NEXT_PUBLIC_FEATURES_ENABLED)) {
    out.delete(k);
  }
  return out;
}

/** @deprecated Use `getDisabledFeatures()` */
export function getDisabledFeaturesFromEnv(): Set<FeatureKey> {
  return getDisabledFeatures();
}

export function isFeatureEnabled(
  key: FeatureKey,
  disabled: Set<FeatureKey> = getDisabledFeatures(),
): boolean {
  return !disabled.has(key);
}

type PageRule = { prefix: string; feature: FeatureKey };

/** Longest prefix wins. Root `/` is not gated (always reachable). */
const PAGE_RULES_RAW: PageRule[] = [
  { prefix: "/activity", feature: "activity" },
  { prefix: "/analytics", feature: "analytics" },
  { prefix: "/health", feature: "health" },
  { prefix: "/sessions", feature: "sessions" },
  { prefix: "/workflows", feature: "workflows" },
  { prefix: "/runbooks", feature: "runbooks" },
  { prefix: "/scheduler", feature: "scheduler" },
  { prefix: "/incidents", feature: "incidents" },
  { prefix: "/audit", feature: "audit" },
  { prefix: "/search", feature: "search" },
  { prefix: "/templates", feature: "templates" },
  { prefix: "/integrations", feature: "integrations" },
  { prefix: "/alerts", feature: "alerts" },
  { prefix: "/sources", feature: "sources" },
  { prefix: "/models", feature: "models" },
  { prefix: "/memory", feature: "memory" },
  { prefix: "/skills", feature: "skills" },
];
const PAGE_RULES: PageRule[] = [...PAGE_RULES_RAW].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

type ApiRule = { prefix: string; feature: FeatureKey };

const API_RULES_RAW: ApiRule[] = [
  { prefix: "/api/analytics", feature: "analytics" },
  { prefix: "/api/activity", feature: "activity" },
  { prefix: "/api/health", feature: "health" },
  { prefix: "/api/search", feature: "search" },
  { prefix: "/api/incidents", feature: "incidents" },
  { prefix: "/api/approvals", feature: "approvals" },
  { prefix: "/api/webhooks", feature: "webhooks" },
  { prefix: "/api/scheduled-jobs", feature: "scheduler" },
  { prefix: "/api/workflows", feature: "workflows" },
  { prefix: "/api/integrations", feature: "integrations" },
];
const API_RULES: ApiRule[] = [...API_RULES_RAW].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

export function pathSkipsFeatureGate(pathname: string): boolean {
  if (pathname.startsWith("/api/auth")) return true;
  if (pathname.startsWith("/api/ping")) return true;
  if (pathname.startsWith("/login")) return true;
  // Inbound provider webhooks (signature-verified); must stay reachable.
  if (pathname.includes("/integrations/") && pathname.includes("/webhook")) return true;
  return false;
}

export function getFeatureForPagePath(pathname: string): FeatureKey | null {
  if (pathname === "/") return null;
  for (const { prefix, feature } of PAGE_RULES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return feature;
  }
  return null;
}

export function getFeatureForApiPath(pathname: string): FeatureKey | null {
  for (const { prefix, feature } of API_RULES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return feature;
  }
  return null;
}

export function isPathAllowedByFeatureFlags(
  pathname: string,
  disabled: Set<FeatureKey> = getDisabledFeatures(),
): boolean {
  if (pathSkipsFeatureGate(pathname)) return true;
  if (pathname.startsWith("/api/")) {
    const f = getFeatureForApiPath(pathname);
    if (!f) return true;
    return isFeatureEnabled(f, disabled);
  }
  const f = getFeatureForPagePath(pathname);
  if (!f) return true;
  return isFeatureEnabled(f, disabled);
}

/** If this API path is blocked by feature flags, returns the feature key (for 403 responses). */
export function apiFeatureGateDenied(
  pathname: string,
  disabled: Set<FeatureKey> = getDisabledFeatures(),
): FeatureKey | null {
  if (!pathname.startsWith("/api/")) return null;
  if (pathSkipsFeatureGate(pathname)) return null;
  const f = getFeatureForApiPath(pathname);
  if (!f) return null;
  return isFeatureEnabled(f, disabled) ? null : f;
}
