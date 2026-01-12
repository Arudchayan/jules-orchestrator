import {
  filterActivitiesByOriginators,
  normalizeOriginator,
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
});
