import { describe, expect, it } from "vitest"

process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY ??= "test-secret-backup"

import { decryptConfig } from "@/lib/security"
import { buildBackupPayload, configForRestore } from "./backup"

const date = new Date("2026-07-25T06:00:00.000Z")

describe("buildBackupPayload", () => {
  it("serializes workflows and masks integration secrets", () => {
    const payload = buildBackupPayload({
      exportedAt: date,
      workflows: [
        {
          id: "workflow-1",
          name: "Nightly",
          description: null,
          isActive: true,
          createdAt: date,
          updatedAt: date,
          userId: "user-1",
          teamId: null,
          steps: [],
        },
      ],
      integrations: [
        {
          id: "integration-1",
          type: "slack",
          name: "Slack",
          config: JSON.stringify({ botToken: "xoxb-real-token", channel: "#ops" }),
          isActive: true,
          lastSyncAt: null,
          createdAt: date,
          updatedAt: date,
          userId: "user-1",
          teamId: null,
        },
      ],
    })

    expect(payload).toMatchObject({
      version: 1,
      exportedAt: "2026-07-25T06:00:00.000Z",
      workflows: [{ id: "workflow-1", name: "Nightly" }],
      integrations: [
        {
          id: "integration-1",
          config: { botToken: "••••••••", channel: "#ops" },
        },
      ],
    })
  })
})

describe("configForRestore", () => {
  it("returns encrypted blob with enc:v1: prefix", () => {
    const blob = configForRestore({ channel: "#ops", apiKey: "secret-123" })
    expect(blob.startsWith("enc:v1:")).toBe(true)
    expect(decryptConfig(blob)).toEqual({ channel: "#ops", apiKey: "secret-123" })
  })

  it("encrypts empty object for non-object config", () => {
    for (const bad of ["not an object", null, undefined, ["x"]]) {
      const blob = configForRestore(bad)
      expect(blob.startsWith("enc:v1:")).toBe(true)
      expect(decryptConfig(blob)).toEqual({})
    }
  })
})
