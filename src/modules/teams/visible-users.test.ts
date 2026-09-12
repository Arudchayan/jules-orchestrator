import { describe, expect, it, vi } from "vitest";

import { getTeamVisibility, snapshotOwnerWhere } from "./visible-users";

function prismaWith(mine: string[], peers: { userId: string; teamId: string }[]) {
  return {
    teamMember: {
      findMany: vi.fn(async (args: { where: { userId?: string; teamId?: { in: string[] } } }) => {
        if (args.where.userId) {
          return mine.map((teamId) => ({ userId: args.where.userId as string, teamId }));
        }
        const wanted = new Set(args.where.teamId?.in ?? []);
        return peers.filter((p) => wanted.has(p.teamId));
      }),
    },
  };
}

describe("getTeamVisibility", () => {
  it("returns only self when the user is in no team", async () => {
    const visibility = await getTeamVisibility(prismaWith([], []), "u-solo");
    expect(visibility).toEqual({ visibleUserIds: ["u-solo"], teamIds: [] });
  });

  it("includes teammates and excludes outsiders", async () => {
    const prisma = prismaWith(
      ["t1"],
      [
        { userId: "u-me", teamId: "t1" },
        { userId: "u-mate", teamId: "t1" },
        { userId: "u-stranger", teamId: "t2" },
      ],
    );
    const visibility = await getTeamVisibility(prisma, "u-me");
    expect(visibility.teamIds).toEqual(["t1"]);
    expect(visibility.visibleUserIds).toContain("u-me");
    expect(visibility.visibleUserIds).toContain("u-mate");
    expect(visibility.visibleUserIds).not.toContain("u-stranger");
  });

  it("unions memberships across several teams", async () => {
    const prisma = prismaWith(
      ["t1", "t2"],
      [
        { userId: "u-me", teamId: "t1" },
        { userId: "u-a", teamId: "t1" },
        { userId: "u-b", teamId: "t2" },
      ],
    );
    const visibility = await getTeamVisibility(prisma, "u-me");
    expect(new Set(visibility.visibleUserIds)).toEqual(new Set(["u-me", "u-a", "u-b"]));
  });
});

describe("snapshotOwnerWhere", () => {
  it("keeps unattributed (null-owner) rows visible", () => {
    expect(snapshotOwnerWhere(["u1"])).toEqual({
      OR: [{ userId: { in: ["u1"] } }, { userId: null }],
    });
  });
});
