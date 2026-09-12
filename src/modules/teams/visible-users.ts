/**
 * Team visibility for fleet reads (G65/G66).
 *
 * Team membership is M:N, so a single `teamId` column on snapshots would be
 * lossy (a user in N teams has no single team). Instead reads scope to the
 * *visible user set*: me + anyone sharing at least one team with me.
 * Snapshots with `userId == null` (pre-attribution sync rows) stay visible
 * to everyone — same rule as `authorizeBulkCards` in inbox/bulk-message.
 */

type TeamMemberRow = { userId: string; teamId: string };

type VisibilityPrisma = {
  teamMember: {
    findMany: (args: {
      where: { userId: string } | { teamId: { in: string[] } };
      select: { userId?: true; teamId?: true };
    }) => Promise<TeamMemberRow[]>;
  };
};

export type TeamVisibility = {
  /** Me + teammates (users sharing >= 1 team with me). Always includes me. */
  visibleUserIds: string[];
  /** My team ids (empty when I am in no team). */
  teamIds: string[];
};

export async function getTeamVisibility(
  prisma: VisibilityPrisma,
  userId: string,
): Promise<TeamVisibility> {
  const memberships = await prisma.teamMember.findMany({
    where: { userId },
    select: { teamId: true },
  });
  const teamIds = [...new Set(memberships.map((m) => m.teamId))];
  if (teamIds.length === 0) return { visibleUserIds: [userId], teamIds: [] };

  const peers = await prisma.teamMember.findMany({
    where: { teamId: { in: teamIds } },
    select: { userId: true },
  });
  return {
    visibleUserIds: [...new Set([userId, ...peers.map((p) => p.userId)])],
    teamIds,
  };
}

/** Prisma `where` fragment for user-owned snapshot rows. */
export function snapshotOwnerWhere(visibleUserIds: string[]) {
  return {
    OR: [{ userId: { in: visibleUserIds } }, { userId: null }],
  };
}
