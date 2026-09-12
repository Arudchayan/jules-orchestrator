import { fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "sonner"

import InboxPage from "./page"

const replaceMock = vi.fn()
const pushMock = vi.fn()
const sendMessageMock = vi.fn()
const getSessionMock = vi.fn()
const searchParamsState = { value: new URLSearchParams() }
const fetchMock = vi.fn()

vi.mock("next/navigation", () => ({
  usePathname: () => "/inbox",
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  useSearchParams: () => searchParamsState.value,
}))

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock("@/hooks/use-jules-api-key", () => ({
  useJulesApiKeyConfigured: () => true,
}))

vi.mock("@/hooks/use-jules-sessions-catalog", () => ({
  JULES_SESSIONS_CATALOG_QUERY_KEY: ["jules", "sessions", "catalog"],
  useJulesSessionsCatalog: () => ({
    data: {
      sessions: [
        {
          id: "needs-1",
          name: "sessions/needs-1",
          title: "Needs Feedback",
          prompt: "Please reply",
          state: "AWAITING_USER_FEEDBACK",
          url: "https://example.com/needs-1",
          createTime: "2024-01-01T00:00:00.000Z",
          updateTime: "2024-01-05T00:00:00.000Z",
          sourceContext: { source: "github/acme/app" },
        },
        {
          id: "failed-1",
          name: "sessions/failed-1",
          title: "Failed Session",
          prompt: "It failed",
          state: "FAILED",
          url: "https://example.com/failed-1",
          createTime: "2024-01-01T00:00:00.000Z",
          updateTime: "2024-01-04T00:00:00.000Z",
          sourceContext: { source: "github/acme/app" },
        },
        {
          id: "done-1",
          name: "sessions/done-1",
          title: "Completed Session",
          prompt: "Finished",
          state: "COMPLETED",
          url: "https://example.com/done-1",
          createTime: "2024-01-01T00:00:00.000Z",
          updateTime: "2024-01-03T00:00:00.000Z",
          sourceContext: { source: "github/acme/docs" },
        },
      ],
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/modules/jules-bridge", async () => {
  const actual = await vi.importActual<typeof import("@/modules/jules-bridge")>("@/modules/jules-bridge")
  return {
    ...actual,
    getJulesClient: () => ({
      sendMessage: sendMessageMock,
      getSession: getSessionMock,
    }),
    getSessionId: (session: { id?: string; name: string }) =>
      session.id || session.name.split("/").pop() || session.name,
  }
})

function renderWithClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <InboxPage />
    </QueryClientProvider>,
  )
}

describe("InboxPage", () => {
  beforeEach(() => {
    replaceMock.mockReset()
    pushMock.mockReset()
    sendMessageMock.mockReset()
    getSessionMock.mockReset()
    getSessionMock.mockResolvedValue({ id: "needs-1", name: "sessions/needs-1" })
    searchParamsState.value = new URLSearchParams()
    fetchMock.mockReset()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        configured: true,
        snapshotAvailable: false,
        cards: [],
      }),
    })
    vi.stubGlobal("fetch", fetchMock)
  })

  it("renders list view with needs-reply and failed chips", () => {
    renderWithClient()

    expect(screen.getByRole("heading", { name: "Inbox" })).toBeInTheDocument()
    expect(screen.getByText("Needs reply")).toBeInTheDocument()
    expect(screen.getAllByText("Failed").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Needs Feedback").length).toBeGreaterThan(0)
    expect(screen.getByText("Completed Session")).toBeInTheDocument()
  })

  it("updates the URL-backed view when switching to kanban", () => {
    renderWithClient()

    fireEvent.click(screen.getByRole("button", { name: /kanban/i }))

    expect(replaceMock).toHaveBeenCalledWith("/inbox?view=kanban", { scroll: false })
  })

  it("applies ops density styling to the inbox shell", () => {
    const { container } = renderWithClient()

    expect(container.querySelector(".ops-dense")).toBeInTheDocument()
  })

  it("filters by URL-backed repo group", () => {
    searchParamsState.value = new URLSearchParams("repo=acme%2Fdocs")

    renderWithClient()

    expect(screen.getByText("Completed Session")).toBeInTheDocument()
    expect(screen.queryByText("Needs Feedback")).not.toBeInTheDocument()
  })

  it("emits inbox view telemetry", async () => {
    renderWithClient()

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/telemetry/events",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining("inbox_view"),
        }),
      )
    })
  })

  it("prefetches session detail when hovering a row", async () => {
    renderWithClient()

    fireEvent.mouseEnter(screen.getByRole("button", { name: "Open Needs Feedback" }))

    await vi.waitFor(() => {
      expect(getSessionMock).toHaveBeenCalledWith("sessions/needs-1")
    })
  })

  it("shows hover actions for reply, detail, and Jules", () => {
    renderWithClient()

    expect(screen.getByRole("button", { name: "Reply to Needs Feedback" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open Needs Feedback in Jules" })).toHaveAttribute(
      "href",
      "https://example.com/needs-1",
    )
    fireEvent.click(screen.getByRole("button", { name: "Open Needs Feedback details" }))

    expect(pushMock).toHaveBeenCalledWith("/sessions/needs-1")
  })

  it("surfaces stuck running sessions with a badge", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ok: true,
        configured: true,
        snapshotAvailable: true,
        cards: [
          {
            id: "stuck-1",
            title: "Long running job",
            prompt: "Investigate the migration.",
            column: "running",
            state: "IN_PROGRESS",
            hasPullRequest: false,
            isFailed: false,
            triageScore: 40,
            updatedAtMs: Date.parse("2024-01-01T03:00:00.000Z"),
            minutesWaiting: 330,
            url: "https://example.com/stuck-1",
            source: "github/acme/app",
            repoLabel: "acme/app",
            failReasonRaw: null,
            lastAgentQuestion: null,
            isStuck: true,
          },
        ],
      }),
    })

    renderWithClient()

    expect(await screen.findByText("Long running job")).toBeInTheDocument()
    expect(screen.getByText("Stuck")).toBeInTheDocument()
  })

  function snapshotCard(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id,
      title: `Title ${id}`,
      prompt: `Prompt ${id}`,
      column: "needs_you",
      state: "AWAITING_USER_FEEDBACK",
      hasPullRequest: false,
      isFailed: false,
      triageScore: 10,
      updatedAtMs: Date.parse("2024-01-05T00:00:00.000Z"),
      minutesWaiting: 5,
      url: `https://example.com/${id}`,
      source: "github/acme/app",
      repoLabel: "acme/app",
      failReasonRaw: null,
      lastAgentQuestion: null,
      isStuck: false,
      ...overrides,
    }
  }

  it("appends the next page via Load more, dedupes, and hides the button at the end", async () => {
    const cardA = snapshotCard("page1-a", { updatedAtMs: Date.parse("2024-01-05T00:00:00.000Z") })
    const cardB = snapshotCard("page1-b", { updatedAtMs: Date.parse("2024-01-04T00:00:00.000Z") })
    const cardC = snapshotCard("page2-c", { updatedAtMs: Date.parse("2024-01-03T00:00:00.000Z") })
    fetchMock.mockImplementation(async (url: unknown) => {
      const href = typeof url === "string" ? url : String(url)
      if (href.includes("/api/inbox/cards")) {
        expect(href).toContain("limit=50")
        expect(href).not.toContain("limit=500")
        if (href.includes("cursor=")) {
          expect(href).toContain("cursor=cursor-2")
          return {
            ok: true,
            json: async () => ({
              ok: true,
              configured: true,
              snapshotAvailable: true,
              cards: [cardA, cardC],
              nextCursor: null,
            }),
          }
        }
        return {
          ok: true,
          json: async () => ({
            ok: true,
            configured: true,
            snapshotAvailable: true,
            cards: [cardA, cardB],
            nextCursor: "cursor-2",
          }),
        }
      }
      if (href.includes("/api/telemetry/sync-status")) {
        return { ok: false, json: async () => ({}) }
      }
      return { ok: true, json: async () => ({}) }
    })

    renderWithClient()

    expect(await screen.findByText("Title page1-a")).toBeInTheDocument()
    expect(screen.getByText("Title page1-b")).toBeInTheDocument()
    expect(screen.queryByText("Title page2-c")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /load more/i })).toHaveTextContent("Load more (2+)")

    fireEvent.click(screen.getByRole("button", { name: /load more/i }))

    expect(await screen.findByText("Title page2-c")).toBeInTheDocument()
    expect(screen.getAllByText("Title page1-a")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument()
    const cardCalls = fetchMock.mock.calls
      .map(([url]) => String(url))
      .filter((href) => href.includes("/api/inbox/cards"))
    expect(cardCalls).toHaveLength(2)
    expect(cardCalls[1]).toContain("cursor=cursor-2")
  })

  it("keeps column filters working across loaded pages", async () => {
    searchParamsState.value = new URLSearchParams("column=done")
    const cardA = snapshotCard("filter-a", { column: "needs_you" })
    const cardDone = snapshotCard("filter-done", { column: "done", state: "COMPLETED" })
    fetchMock.mockImplementation(async (url: unknown) => {
      const href = typeof url === "string" ? url : String(url)
      if (href.includes("/api/inbox/cards")) {
        if (href.includes("cursor=")) {
          return {
            ok: true,
            json: async () => ({
              ok: true,
              configured: true,
              snapshotAvailable: true,
              cards: [cardDone],
              nextCursor: null,
            }),
          }
        }
        return {
          ok: true,
          json: async () => ({
            ok: true,
            configured: true,
            snapshotAvailable: true,
            cards: [cardA],
            nextCursor: "cursor-done",
          }),
        }
      }
      if (href.includes("/api/telemetry/sync-status")) {
        return { ok: false, json: async () => ({}) }
      }
      return { ok: true, json: async () => ({}) }
    })

    renderWithClient()

    expect(await screen.findByText("No sessions match this view")).toBeInTheDocument()
    expect(screen.queryByText("Title filter-a")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /load more/i }))

    expect(await screen.findByText("Title filter-done")).toBeInTheDocument()
    expect(screen.queryByText("Title filter-a")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument()
  })

  it("sends bulk replies through the server bulk-message endpoint", async () => {
    vi.mocked(toast.success).mockClear()
    let bulkPayload: unknown = null
    fetchMock.mockImplementation(async (url: unknown, init?: { body?: unknown }) => {
      const href = typeof url === "string" ? url : String(url)
      if (href.includes("/api/inbox/bulk-message")) {
        bulkPayload = JSON.parse(String(init?.body ?? "{}"))
        return {
          ok: true,
          json: async () => ({
            ok: true,
            successCount: 1,
            failureCount: 0,
            results: [{ cardId: "needs-1", ok: true }],
            eventId: "event-1",
            persisted: true,
          }),
        }
      }
      if (href.includes("/api/telemetry/sync-status")) {
        return { ok: false, json: async () => ({}) }
      }
      return {
        ok: true,
        json: async () => ({
          ok: true,
          configured: true,
          snapshotAvailable: false,
          cards: [],
        }),
      }
    })

    renderWithClient()

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Needs Feedback" }))
    fireEvent.click(screen.getByRole("button", { name: /bulk reply/i }))
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Ship it" } })
    fireEvent.click(screen.getByRole("button", { name: "Send message" }))

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/inbox/bulk-message",
        expect.objectContaining({ method: "POST" }),
      )
    })
    expect(bulkPayload).toEqual({ cardIds: ["needs-1"], body: "Ship it" })
    await vi.waitFor(() => {
      expect(vi.mocked(toast.success)).toHaveBeenCalledWith(
        "Replies sent",
        expect.objectContaining({ description: expect.stringContaining("1 session") }),
      )
    })
    expect(sendMessageMock).not.toHaveBeenCalled()
  })
})
