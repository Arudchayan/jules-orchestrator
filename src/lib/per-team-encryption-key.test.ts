import { describe, expect, it } from "vitest"

import { deriveTeamEncryptionKeyDescriptor } from "./per-team-encryption-key"

describe("deriveTeamEncryptionKeyDescriptor", () => {
  it("derives stable non-secret key identifiers per team", () => {
    expect(deriveTeamEncryptionKeyDescriptor("team-1", "root-secret")).toEqual(
      deriveTeamEncryptionKeyDescriptor("team-1", "root-secret"),
    )
    expect(deriveTeamEncryptionKeyDescriptor("team-1", "root-secret").keyId).toMatch(/^team_[a-f0-9]{16}$/)
    expect(deriveTeamEncryptionKeyDescriptor("team-2", "root-secret").keyId).not.toBe(
      deriveTeamEncryptionKeyDescriptor("team-1", "root-secret").keyId,
    )
  })
})
