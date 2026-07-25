export type SimilarFailureRow = {
  julesSessionId: string
  title: string | null
  state: string
  failReasonRaw: string | null
  rank: number
  updatedAt: Date | null
}

export type SimilarFailureQueryClient = {
  $queryRaw<T = unknown>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>
}

export function normalizeFailureSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ").slice(0, 500)
}

export async function searchSimilarFailures(
  prisma: SimilarFailureQueryClient,
  query: string,
  limit = 10,
): Promise<SimilarFailureRow[]> {
  const normalizedQuery = normalizeFailureSearchQuery(query)
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50)
  if (!normalizedQuery) return []

  return prisma.$queryRaw<SimilarFailureRow[]>`
    SELECT
      "julesSessionId",
      "title",
      "state",
      "failReasonRaw",
      ts_rank("failReasonSearch", plainto_tsquery('english', ${normalizedQuery})) AS "rank",
      "updateTime" AS "updatedAt"
    FROM "JulesSessionSnapshot"
    WHERE "failReasonSearch" @@ plainto_tsquery('english', ${normalizedQuery})
    ORDER BY "rank" DESC, "updateTime" DESC NULLS LAST
    LIMIT ${safeLimit}
  `
}
