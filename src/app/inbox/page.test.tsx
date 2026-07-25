import { fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import InboxPage from "./page"

const replaceMock = vi.fn()
const pushMock = vi.fn()
const sendMessageMock = vi.fn()

vi.mock("next/navigation", () => ({
  usePathname: () => "/inbox",
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  useSearchParams: () => new URLSearchParams(),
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
        },
      ],
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/lib/jules-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/jules-api")>("@/lib/jules-api")
  return {
    ...actual,
    getJulesClient: () => ({
      sendMessage: sendMessageMock,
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
})
