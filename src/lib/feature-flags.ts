/**
 * Feature flags for the product surface (sessions now; workflows/integrations later).
 * Optional env:
 * - `NEXT_PUBLIC_FEATURES_DISABLED` — comma-separated keys to disable further
 * - `NEXT_PUBLIC_FEATURES_ENABLED` — subtract from the disabled set (opt-in)
 */

export const FEATURE_KEYS = ["sessions", "workflows", "integrations"] as const;

/**
 * Month 1 ships the sessions triage console. Workflows and integrations stay off
 * by default until the M2/M3 roadmap work makes those surfaces real.
 */
export const BUILTIN_DISABLED_FEATURES: readonly FeatureKey[] = ["workflows", "integrations"];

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

const PAGE_RULES_RAW: PageRule[] = [
  { prefix: "/sessions", feature: "sessions" },
  { prefix: "/automation", feature: "workflows" },
  { prefix: "/workflows", feature: "workflows" },
  { prefix: "/integrations", feature: "integrations" },
];
const PAGE_RULES: PageRule[] = [...PAGE_RULES_RAW].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

type ApiRule = { prefix: string; feature: FeatureKey };

const API_RULES_RAW: ApiRule[] = [
  { prefix: "/api/automation", feature: "workflows" },
  { prefix: "/api/workflows", feature: "workflows" },
  { prefix: "/api/integrations", feature: "integrations" },
];
const API_RULES: ApiRule[] = [...API_RULES_RAW].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

export function pathSkipsFeatureGate(pathname: string): boolean {
  if (pathname.startsWith("/api/auth")) return true;
  if (pathname.startsWith("/api/ping")) return true;
  if (pathname.startsWith("/api/webhooks/")) return true;
  if (pathname.startsWith("/login")) return true;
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
