import { beforeEach, describe, expect, it, vi } from "vitest"

process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY = "test-secret"

import {
  getServerJulesApiKeyForUser,
  setServerJulesApiKeyForUser,
  type JulesKeyVaultPrisma,
} from "./server-key"

const prisma: JulesKeyVaultPrisma = {
  userJulesKey: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
}

describe("server Jules key vault", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("stores encrypted per-user Jules API keys", async () => {
    await setServerJulesApiKeyForUser(prisma, {
      userId: "user-1",
      apiKey: "jules-secret",
    })

    const call = vi.mocked(prisma.userJulesKey.upsert).mock.calls[0][0]
    expect(call.where).toEqual({ userId: "user-1" })
    expect(call.create.encryptedKey).toMatch(/^enc:v1:/)
    expect(call.update.encryptedKey).toMatch(/^enc:v1:/)
    expect(call.create.encryptedKey).not.toContain("jules-secret")
    expect(call.update.encryptedKey).not.toContain("jules-secret")
  })

  it("resolves a decrypted per-user key before falling back to env", async () => {
    await setServerJulesApiKeyForUser(prisma, {
      userId: "user-1",
      apiKey: "jules-secret",
    })
    const encryptedKey = vi.mocked(prisma.userJulesKey.upsert).mock.calls[0][0].create.encryptedKey
    vi.mocked(prisma.userJulesKey.findUnique).mockResolvedValue({ encryptedKey } as never)

    await expect(getServerJulesApiKeyForUser(prisma, "user-1")).resolves.toBe("jules-secret")
  })
})
