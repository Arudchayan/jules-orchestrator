import { describe, expect, it } from "vitest"

import { computePrMergeLag, githubPullRequestApiUrl } from "./github-pr-merge-lag"

describe("githubPullRequestApiUrl", () => {
  it("maps GitHub PR web URLs to API URLs", () => {
    expect(githubPullRequestApiUrl("https://github.com/acme/app/pull/42")).toBe(
      "https://api.github.com/repos/acme/app/pulls/42",
    )
  })

  it("ignores non-GitHub or non-PR URLs", () => {
    expect(githubPullRequestApiUrl("https://gitlab.com/acme/app/-/merge_requests/1")).toBeNull()
    expect(githubPullRequestApiUrl("https://github.com/acme/app/issues/42")).toBeNull()
  })
})

describe("computePrMergeLag", () => {
  it("averages merge lag hours for merged PRs", () => {
    expect(
      computePrMergeLag([
        {
          createdAt: "2026-07-24T00:00:00.000Z",
          mergedAt: "2026-07-24T06:00:00.000Z",
        },
        {
          createdAt: "2026-07-24T00:00:00.000Z",
          mergedAt: "2026-07-24T03:00:00.000Z",
        },
      ]),
    ).toEqual({ count: 2, averageHours: 4.5 })
  })
})
