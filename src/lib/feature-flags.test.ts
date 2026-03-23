import { describe, it, expect, afterEach, vi } from "vitest"
import {
  apiFeatureGateDenied,
  BUILTIN_DISABLED_FEATURES,
  getFeatureForApiPath,
  getFeatureForPagePath,
  isPathAllowedByFeatureFlags,
  parseFeaturesDisabledList,
  parseFeaturesEnabledList,
} from "./feature-flags"

describe("feature-flags", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("maps page and API paths to features", () => {
    expect(getFeatureForPagePath("/activity")).toBe("activity")
    expect(getFeatureForPagePath("/sessions/foo")).toBe("sessions")
    expect(getFeatureForPagePath("/")).toBeNull()
    expect(getFeatureForApiPath("/api/analytics")).toBe("analytics")
    expect(getFeatureForApiPath("/api/integrations/vercel/webhook")).toBe("integrations")
  })

  it("parses disabled and enabled lists case-insensitively", () => {
    const disabled = parseFeaturesDisabledList(" Analytics , SESSIONS ")
    expect(disabled.has("analytics")).toBe(true)
    expect(disabled.has("sessions")).toBe(true)
    expect(parseFeaturesEnabledList("MEMORY").has("memory")).toBe(true)
  })

  it("builtin disables memory by default", () => {
    expect(BUILTIN_DISABLED_FEATURES.includes("memory")).toBe(true)
  })

  it("allows integration webhooks when integrations feature is disabled", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "integrations")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "")
    expect(
      isPathAllowedByFeatureFlags("/api/integrations/vercel/webhook"),
    ).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/integrations")).toBe(false)
  })

  it("apiFeatureGateDenied skips webhooks and returns key for gated API prefixes", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "integrations")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "")
    expect(apiFeatureGateDenied("/api/integrations")).toBe("integrations")
    expect(apiFeatureGateDenied("/api/integrations/vercel/webhook")).toBeNull()
    expect(apiFeatureGateDenied("/api/ping")).toBeNull()
  })

  it("opts in memory via NEXT_PUBLIC_FEATURES_ENABLED", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "memory")
    expect(isPathAllowedByFeatureFlags("/memory")).toBe(true)
  })

  it("allows ping and auth routes regardless of flags", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "health,analytics")
    expect(isPathAllowedByFeatureFlags("/api/ping")).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/auth/signin")).toBe(true)
  })
})
