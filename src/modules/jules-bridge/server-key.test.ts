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

    expect(prisma.userJulesKey.upsert).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      create: {
        userId: "user-1",
        encryptedKey: expect.stringMatching(/^enc:v1:/),
      },
      update: {
        encryptedKey: expect.stringMatching(/^enc:v1:/),
      },
    })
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
