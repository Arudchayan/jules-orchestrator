import type { Activity } from "@/modules/jules-bridge"

export function createMockActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    name: "sessions/test-1/activities/act-1",
    id: "act-1",
    originator: "agent",
    description: "Working…",
    createTime: "2024-01-01T00:00:00Z",
    ...overrides,
  }
}
