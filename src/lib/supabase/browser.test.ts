import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const createBrowserClientMock = vi.hoisted(() => vi.fn(() => ({ mocked: true })))

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: createBrowserClientMock,
}))

import { getBrowserClient } from "./browser"

describe("getBrowserClient", () => {
  beforeEach(() => {
    createBrowserClientMock.mockClear()
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("reads public env at call time and creates a fresh client per call", () => {
    const first = getBrowserClient()
    const second = getBrowserClient()

    expect(createBrowserClientMock).toHaveBeenCalledTimes(2)
    expect(createBrowserClientMock).toHaveBeenNthCalledWith(
      1,
      "https://example.supabase.co",
      "anon-key",
    )
    expect(createBrowserClientMock).toHaveBeenNthCalledWith(
      2,
      "https://example.supabase.co",
      "anon-key",
    )
    expect(first).not.toBe(second)
  })

  it("passes missing env through without custom validation", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")

    getBrowserClient()

    expect(createBrowserClientMock).toHaveBeenCalledWith("", "")
  })
})
