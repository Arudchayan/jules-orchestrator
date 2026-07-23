import { describe, expect, it } from "vitest"

import {
  createOptimisticActivity,
  isOptimisticActivityId,
  mergeActivitiesPreservingOptimistic,
  reconcileActivities,
} from "./optimistic-activity"
import { createMockActivity } from "@/test-utils"

describe("optimistic-activity", () => {
  it("creates optimistic activities with prefixed ids", () => {
    const activity = createOptimisticActivity("Hello world", "sess-1")
    expect(isOptimisticActivityId(activity.id)).toBe(true)
    expect(activity.originator).toBe("user")
    expect(activity.userMessaged?.userMessage).toBe("Hello world")
    expect(activity.description).toBe("Hello world")
  })

  it("preserves optimistic bubbles when merging server activities", () => {
    const optimistic = createOptimisticActivity("Pending send", "sess-1")
    const server = [createMockActivity({ id: "server-1", description: "Agent reply" })]
    const merged = mergeActivitiesPreservingOptimistic(server, [optimistic])
    expect(merged).toHaveLength(2)
    expect(merged.some((a) => a.id === optimistic.id)).toBe(true)
  })

  it("keeps optimistic even when server already has the same message text", () => {
    const optimistic = createOptimisticActivity("Hello", "sess-1")
    const server = [
      createMockActivity({
        id: "server-user-1",
        originator: "user",
        description: "Hello",
        userMessaged: { userMessage: "Hello" },
      }),
    ]
    const merged = mergeActivitiesPreservingOptimistic(server, [optimistic])
    expect(merged).toHaveLength(2)
    expect(merged.some((a) => a.id === optimistic.id)).toBe(true)
  })

  it("upserts server activities after load-more without dropping older pages", () => {
    const older = createMockActivity({ id: "old-1", description: "Older" })
    const live = createMockActivity({
      id: "live-1",
      description: "Stale text",
      agentMessaged: { agentMessage: "Stale" },
    })
    const optimistic = createOptimisticActivity("Pending", "sess-1")
    const previous = [older, live, optimistic]

    const serverPage = [
      createMockActivity({
        id: "live-1",
        description: "Fresh text",
        agentMessaged: { agentMessage: "Fresh" },
      }),
      createMockActivity({ id: "new-1", description: "Brand new" }),
    ]

    const reconciled = reconcileActivities(serverPage, previous, true)
    expect(reconciled.find((a) => a.id === "old-1")).toBeTruthy()
    expect(reconciled.find((a) => a.id === "live-1")?.agentMessaged?.agentMessage).toBe("Fresh")
    expect(reconciled.find((a) => a.id === "new-1")).toBeTruthy()
    expect(reconciled.some((a) => a.id === optimistic.id)).toBe(true)
  })
})
