import { describe, expect, it, vi } from "vitest"

import RootPage from "./page"

const redirectMock = vi.hoisted(() => vi.fn())

vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    redirectMock(href)
  },
}))

describe("RootPage", () => {
  it("redirects the root route to the inbox", () => {
    RootPage()

    expect(redirectMock).toHaveBeenCalledWith("/inbox")
  })
})
