import { describe, it, expect } from "vitest";
import { buildSessionChartData } from "@/lib/session-charts";
import type { Session } from "@/lib/jules-api";

const baseSession: Omit<Session, "createTime" | "state" | "name" | "prompt" | "url" | "updateTime"> = {
  id: "session-1",
};

const makeSession = (overrides: Partial<Session>): Session => ({
  name: overrides.name ?? "sessions/session-1",
  prompt: overrides.prompt ?? "Test",
  state: overrides.state ?? "QUEUED",
  url: overrides.url ?? "https://example.com",
  createTime: overrides.createTime ?? "2024-01-01T10:00:00Z",
  updateTime: overrides.updateTime ?? "2024-01-01T10:00:00Z",
  ...baseSession,
  ...overrides,
});

describe("buildSessionChartData", () => {
  it("aggregates sessions in a single pass for the last 7 days", () => {
    const now = new Date("2024-01-07T12:00:00Z");
    const sessions: Session[] = [
      makeSession({ state: "COMPLETED", createTime: "2024-01-07T02:00:00Z" }),
      makeSession({ state: "FAILED", createTime: "2024-01-06T02:00:00Z", id: "session-2" }),
      makeSession({ state: "IN_PROGRESS", createTime: "2024-01-06T05:00:00Z", id: "session-3" }),
    ];

    const result = buildSessionChartData(sessions, now);

    const lastDay = result.overTime[result.overTime.length - 1];
    const previousDay = result.overTime[result.overTime.length - 2];

    expect(lastDay.sessions).toBe(1);
    expect(lastDay.completed).toBe(1);
    expect(lastDay.failed).toBe(0);

    expect(previousDay.sessions).toBe(2);
    expect(previousDay.completed).toBe(0);
    expect(previousDay.failed).toBe(1);

    expect(result.statusDistribution).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "COMPLETED", value: 1 }),
        expect.objectContaining({ status: "FAILED", value: 1 }),
        expect.objectContaining({ status: "IN_PROGRESS", value: 1 }),
      ])
    );
  });

  it("returns empty totals when no sessions are provided", () => {
    const now = new Date("2024-01-07T12:00:00Z");
    const result = buildSessionChartData([], now);

    expect(result.overTime).toHaveLength(7);
    expect(result.overTime.every((point) => point.sessions === 0)).toBe(true);
    expect(result.statusDistribution).toEqual([]);
    expect(result.hasOverTimeData).toBe(false);
  });

  it("ignores sessions outside the last 7 days", () => {
    const now = new Date("2024-01-07T12:00:00Z");
    const sessions: Session[] = [
      makeSession({ state: "FAILED", createTime: "2023-12-25T10:00:00Z" }),
    ];

    const result = buildSessionChartData(sessions, now);

    expect(result.overTime.every((point) => point.sessions === 0)).toBe(true);
    expect(result.statusDistribution).toEqual([
      expect.objectContaining({ status: "FAILED", value: 1 }),
    ]);
    expect(result.hasOverTimeData).toBe(false);
  });
});
