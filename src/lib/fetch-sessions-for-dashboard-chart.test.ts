import { describe, it, expect, vi } from "vitest";
import { fetchSessionsForDashboardCatalog } from "./fetch-sessions-for-dashboard-chart";
import type { Session } from "./jules-api";

function sessionAt(iso: string): Session {
  return {
    name: `sessions/${iso}`,
    prompt: "p",
    state: "COMPLETED",
    url: "",
    createTime: iso,
    updateTime: iso,
  };
}

describe("fetchSessionsForDashboardCatalog", () => {
  it("stops paging when the oldest session on a page is before the chart window", async () => {
    const now = new Date("2030-06-15T12:00:00.000Z");

    const listSessions = vi
      .fn()
      .mockResolvedValueOnce({
        sessions: [sessionAt("2030-06-14T10:00:00.000Z")],
        nextPageToken: "t1",
      })
      .mockResolvedValueOnce({
        sessions: [sessionAt("2030-06-01T10:00:00.000Z"), sessionAt("2000-01-01T00:00:00.000Z")],
        nextPageToken: "t2",
      });

    const client = { listSessions } as unknown as import("./jules-api").JulesClient;

    const { sessions: acc, nextPageToken } = await fetchSessionsForDashboardCatalog(client, now);

    expect(listSessions).toHaveBeenCalledTimes(2);
    expect(acc).toHaveLength(3);
    expect(nextPageToken).toBe("t2");
  });

  it("fetches a single page when there is no nextPageToken", async () => {
    const listSessions = vi.fn().mockResolvedValue({
      sessions: [sessionAt("2030-06-10T10:00:00.000Z")],
      nextPageToken: undefined,
    });
    const client = { listSessions } as unknown as import("./jules-api").JulesClient;

    await fetchSessionsForDashboardCatalog(client, new Date("2030-06-10T15:00:00.000Z"));

    expect(listSessions).toHaveBeenCalledTimes(1);
  });
});
