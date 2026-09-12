import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { trackSeenEventId, useInboxStream } from "./use-inbox-stream"

describe("trackSeenEventId", () => {
  it("returns false for new ids and true for repeats", () => {
    const seen = new Set<string>()
    expect(trackSeenEventId(seen, "a")).toBe(false)
    expect(trackSeenEventId(seen, "b")).toBe(false)
    expect(trackSeenEventId(seen, "a")).toBe(true)
    expect(seen.size).toBe(2)
  })

  it("evicts the oldest entry beyond maxSize", () => {
    const seen = new Set<string>()
    expect(trackSeenEventId(seen, "a", 2)).toBe(false)
    expect(trackSeenEventId(seen, "b", 2)).toBe(false)
    expect(trackSeenEventId(seen, "c", 2)).toBe(false)
    expect(seen.has("a")).toBe(false)
    expect(trackSeenEventId(seen, "b", 2)).toBe(true)
    expect(trackSeenEventId(seen, "a", 2)).toBe(false)
  })
})

type Listener = (event: MessageEvent<string>) => void

class FakeEventSource {
  static instances: FakeEventSource[] = []

  url: string
  closed = false
  listeners = new Map<string, Set<Listener>>()

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, callback: Listener) {
    const set = this.listeners.get(type) ?? new Set<Listener>()
    set.add(callback)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, callback: Listener) {
    this.listeners.get(type)?.delete(callback)
  }

  close() {
    this.closed = true
  }

  emit(type: string, data: unknown) {
    const payload = typeof data === "string" ? data : JSON.stringify(data)
    const event = new MessageEvent<string>(type, { data: payload })
    for (const callback of this.listeners.get(type) ?? []) {
      callback(event)
    }
  }
}

function Probe({ enabled = true }: { enabled?: boolean }) {
  useInboxStream({ enabled })
  return null
}

describe("useInboxStream dedupe", () => {
  let queryClient: QueryClient
  let invalidateSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    FakeEventSource.instances = []
    vi.stubGlobal("EventSource", FakeEventSource)
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function renderProbe(enabled = true) {
    return render(
      <QueryClientProvider client={queryClient}>
        <Probe enabled={enabled} />
      </QueryClientProvider>,
    )
  }

  it("connects to the inbox stream and closes on unmount", () => {
    const view = renderProbe()
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.instances[0]?.url).toBe("/api/inbox/stream")
    view.unmount()
    expect(FakeEventSource.instances[0]?.closed).toBe(true)
  })

  it("does not connect when disabled", () => {
    const view = renderProbe(false)
    expect(FakeEventSource.instances).toHaveLength(0)
    view.unmount()
  })

  it("dedupes repeated sync ticks with the same id", () => {
    const view = renderProbe()
    const source = FakeEventSource.instances[0]
    expect(source).toBeDefined()
    if (!source) return

    const syncPayload = { lastSuccessAt: "2026-09-01T00:00:00.000Z" }
    act(() => {
      source.emit("sync", syncPayload)
    })
    expect(invalidateSpy).toHaveBeenCalledTimes(2)

    act(() => {
      source.emit("sync", syncPayload)
    })
    expect(invalidateSpy).toHaveBeenCalledTimes(2)

    act(() => {
      source.emit("sync", { lastSuccessAt: "2026-09-01T00:01:00.000Z" })
    })
    expect(invalidateSpy).toHaveBeenCalledTimes(4)
    view.unmount()
  })

  it("dedupes replayed transition events and fans out to session + activities", () => {
    const view = renderProbe()
    const source = FakeEventSource.instances[0]
    expect(source).toBeDefined()
    if (!source) return

    const transitionPayload = {
      id: "transition-1",
      julesSessionId: "sess-1",
      fromState: "IN_PROGRESS",
      toState: "AWAITING_USER_FEEDBACK",
      observedAt: "2026-09-01T00:00:00.000Z",
    }
    act(() => {
      source.emit("transition", transitionPayload)
    })
    expect(invalidateSpy).toHaveBeenCalledTimes(4)
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["session", "sess-1"] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["activities", "sess-1"] })

    act(() => {
      source.emit("transition", transitionPayload)
    })
    expect(invalidateSpy).toHaveBeenCalledTimes(4)
    view.unmount()
  })

  it("ignores malformed events without invalidating", () => {
    const view = renderProbe()
    const source = FakeEventSource.instances[0]
    expect(source).toBeDefined()
    if (!source) return

    act(() => {
      source.emit("sync", "not-json{{{")
      source.emit("transition", { julesSessionId: "sess-1" })
    })
    expect(invalidateSpy).not.toHaveBeenCalled()
    view.unmount()
  })
})
