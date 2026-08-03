import { describe, expect, it, vi } from "vitest"

import { normalizeFailureSearchQuery, searchSimilarFailures } from "./similar-failures"

describe("normalizeFailureSearchQuery", () => {
  it("collapses whitespace and caps the search query length", () => {
    expect(normalizeFailureSearchQuery("  npm   peer\n dep  ")).toBe("npm peer dep")
    expect(normalizeFailureSearchQuery("x".repeat(600))).toHaveLength(500)
  })
})

describe("searchSimilarFailures", () => {
  it("skips empty queries before issuing raw SQL", async () => {
    const prisma = { $queryRaw: vi.fn() }

    await expect(searchSimilarFailures(prisma, "   ")).resolves.toEqual([])
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })

  it("uses the generated tsvector column and clamps limits", async () => {
    const rows = [
      {
        julesSessionId: "failed-1",
        title: "Fix build",
        state: "FAILED",
        failReasonRaw: "npm peer dependency failure",
        rank: 0.8,
        updatedAt: new Date("2026-07-25T06:00:00.000Z"),
      },
    ]
    const prisma = { $queryRaw: vi.fn().mockResolvedValue(rows) }

    await expect(searchSimilarFailures(prisma, "npm peer dep", 100)).resolves.toBe(rows)

    const [strings, queryA, queryB, limit] = prisma.$queryRaw.mock.calls[0]
    expect(strings.join("")).toContain('"failReasonSearch"')
    expect(queryA).toBe("npm peer dep")
    expect(queryB).toBe("npm peer dep")
    expect(limit).toBe(50)
  })
})
