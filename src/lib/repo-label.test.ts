import { describe, expect, it } from "vitest"

import { getRepoLabelForSession } from "@/app/sessions/components/sessions-get-repo-label"
import { repoLabelForSource } from "./repo-label"

describe("repoLabelForSource", () => {
  it("returns Unknown repository for empty or whitespace sources", () => {
    expect(repoLabelForSource(null)).toBe("Unknown repository")
    expect(repoLabelForSource(undefined)).toBe("Unknown repository")
    expect(repoLabelForSource("")).toBe("Unknown repository")
    expect(repoLabelForSource("   ")).toBe("Unknown repository")
  })

  it("uses the last two path segments", () => {
    expect(repoLabelForSource("github/acme/app")).toBe("acme/app")
    expect(repoLabelForSource("/github.com/acme/api/")).toBe("acme/api")
  })

  it("keeps single-segment sources unchanged", () => {
    expect(repoLabelForSource("local")).toBe("local")
  })
})

describe("getRepoLabelForSession", () => {
  it("returns Unknown repository when sourceContext is missing", () => {
    expect(getRepoLabelForSession({ name: "sessions/1" } as never)).toBe("Unknown repository")
  })
})
