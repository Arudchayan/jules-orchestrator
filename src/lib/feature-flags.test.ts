import { describe, it, expect, afterEach, vi } from "vitest"
import {
  apiFeatureGateDenied,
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
    expect(getFeatureForPagePath("/sessions/foo")).toBe("sessions")
    expect(getFeatureForPagePath("/")).toBeNull()
    expect(getFeatureForApiPath("/api/analytics")).toBeNull()
    expect(getFeatureForApiPath("/api/integrations/vercel/webhook")).toBe("integrations")
    expect(getFeatureForApiPath("/api/workflows/nlp")).toBe("workflows")
  })

  it("parses disabled and enabled lists case-insensitively", () => {
    const disabled = parseFeaturesDisabledList(" Sessions , WORKFLOWS ")
    expect(disabled.has("sessions")).toBe(true)
    expect(disabled.has("workflows")).toBe(true)
    expect(parseFeaturesEnabledList("SESSIONS").has("sessions")).toBe(true)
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

  it("allows ping, auth, and approvals routes regardless of flags", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "workflows,integrations")
    expect(isPathAllowedByFeatureFlags("/api/ping")).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/auth/signin")).toBe(true)
    expect(isPathAllowedByFeatureFlags("/api/approvals/x/approve")).toBe(true)
  })
})
