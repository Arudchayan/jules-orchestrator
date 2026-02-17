import {
  enrichActivities,
  filterActivitiesByOriginators,
  normalizeOriginator,
  parseActivityMetadata,
  parseOriginatorFromMetadata,
  resolveActivityOriginator,
} from "./activity";

describe("activity originator helpers", () => {
  it("normalizes known originators", () => {
    expect(normalizeOriginator("User")).toBe("user");
    expect(normalizeOriginator("system")).toBe("system");
    expect(normalizeOriginator("BOT")).toBe("bot");
  });

  it("returns unknown for unexpected originators", () => {
    expect(normalizeOriginator("custom")).toBe("unknown");
  });

  it("parses originator from metadata", () => {
    const metadata = JSON.stringify({ originator: "bot" });
    expect(parseOriginatorFromMetadata(metadata)).toBe("bot");
  });

  it("resolves originator based on user or metadata", () => {
    expect(resolveActivityOriginator({ userId: "user-1" })).toBe("user");
    expect(resolveActivityOriginator({ user: {} })).toBe("user");
    expect(resolveActivityOriginator({ metadata: JSON.stringify({ originator: "system" }) })).toBe("system");
    expect(resolveActivityOriginator({ metadata: JSON.stringify({ originator: "bot" }) })).toBe("bot");
    expect(resolveActivityOriginator({})).toBe("system");
  });

  it("filters activities by selected originators", () => {
    const activities = [
      { id: "1", originator: "user" as const },
      { id: "2", originator: "system" as const },
      { id: "3", originator: "bot" as const },
    ];

    expect(filterActivitiesByOriginators(activities, [])).toHaveLength(3);
    expect(filterActivitiesByOriginators(activities, ["system", "bot"])).toEqual([
      activities[1],
      activities[2],
    ]);
  });

  it("parses activity metadata safely", () => {
    expect(parseActivityMetadata(JSON.stringify({ foo: "bar" }))).toEqual({ foo: "bar" });
    expect(parseActivityMetadata("not-json")).toEqual({});
    expect(parseActivityMetadata(null)).toEqual({});
  });

  it("enriches activities and reuses cache", () => {
    const activities = [
      {
        id: "a1",
        metadata: JSON.stringify({ originator: "bot", reason: "test" }),
        createdAt: "2026-01-01T00:00:00.000Z",
        user: null,
      },
      {
        id: "a2",
        metadata: null,
        createdAt: "2026-01-01T01:00:00.000Z",
        user: { id: "u1" },
      },
    ];

    const cache = new Map();
    const firstPass = enrichActivities(activities, cache);
    const secondPass = enrichActivities(activities, cache);

    expect(firstPass[0].originator).toBe("bot");
    expect(firstPass[0].parsedMetadata.reason).toBe("test");
    expect(firstPass[1].originator).toBe("user");
    expect(secondPass).toEqual(firstPass);
  });
});
