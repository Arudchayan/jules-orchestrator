import { describe, expect, it, vi } from "vitest"

import SessionsPage from "./page"

const redirectMock = vi.hoisted(() => vi.fn())

vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    redirectMock(href)
  },
}))

describe("SessionsPage alias", () => {
  it("redirects /sessions to /inbox", () => {
    SessionsPage()

    expect(redirectMock).toHaveBeenCalledWith("/inbox")
  })
})
