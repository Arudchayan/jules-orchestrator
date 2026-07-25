import { describe, it, expect, afterEach, vi } from "vitest"
import {
  apiFeatureGateDenied,
  getDisabledFeatures,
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

  it("maps page and API paths to core features only", () => {
    expect(getFeatureForPagePath("/templates")).toBeNull()
    expect(getFeatureForPagePath("/analytics")).toBeNull()
    expect(getFeatureForPagePath("/sessions/foo")).toBe("sessions")
    expect(getFeatureForPagePath("/automation/runs")).toBe("workflows")
    expect(getFeatureForPagePath("/")).toBeNull()
    expect(getFeatureForApiPath("/api/analytics")).toBeNull()
    expect(getFeatureForApiPath("/api/analytics/summary")).toBeNull()
    expect(getFeatureForApiPath("/api/automation/workflows")).toBe("workflows")
    expect(getFeatureForApiPath("/api/integrations/github/events")).toBe("integrations")
    expect(getFeatureForApiPath("/api/workflows/runs")).toBe("workflows")
  })

  it("parses disabled and enabled lists case-insensitively", () => {
    const disabled = parseFeaturesDisabledList(" Sessions , WORKFLOWS ")
    expect(disabled.has("sessions")).toBe(true)
    expect(disabled.has("workflows")).toBe(true)
    expect(parseFeaturesEnabledList("SESSIONS").has("sessions")).toBe(true)
  })

  it("keeps sessions enabled while disabling M2/M3 surfaces by default", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "")

    const disabled = getDisabledFeatures()

    expect(disabled.has("sessions")).toBe(false)
    expect(disabled.has("workflows")).toBe(true)
    expect(disabled.has("integrations")).toBe(true)
  })

  it("gates integration API paths when integrations feature is disabled", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "integrations")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "")
    expect(
      isPathAllowedByFeatureFlags("/api/integrations/github/events"),
    ).toBe(false)
    expect(isPathAllowedByFeatureFlags("/api/integrations")).toBe(false)
  })

  it("apiFeatureGateDenied returns key for gated API prefixes", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "integrations")
    vi.stubEnv("NEXT_PUBLIC_FEATURES_ENABLED", "")
    expect(apiFeatureGateDenied("/api/integrations")).toBe("integrations")
    expect(apiFeatureGateDenied("/api/integrations/github/events")).toBe("integrations")
    expect(apiFeatureGateDenied("/api/ping")).toBeNull()
  })

  it("allows ping, auth, and real webhook routes regardless of flags", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "workflows,integrations")
    expect(isPathAllowedByFeatureFlags("/api/ping")).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/auth/signin")).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/webhooks/slack")).toBe(true)
    expect(apiFeatureGateDenied("/api/webhooks/github")).toBeNull()
  })
})
