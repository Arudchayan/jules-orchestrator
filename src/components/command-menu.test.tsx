import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { vi, describe, it, expect, beforeEach } from "vitest"
import { CommandMenu } from "./command-menu"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const pushMock = vi.fn()

// Mock imports
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}))

vi.mock("@/lib/store", () => {
  const storeState = {
    setTheme: vi.fn(),
    workflows: [
      { id: "wf-1", name: "Test Workflow" }
    ],
  }
  return {
    useAppStore: (selector?: (s: typeof storeState) => unknown) =>
      typeof selector === "function" ? selector(storeState) : storeState,
  }
})

vi.mock("@/modules/jules-bridge", () => ({
  getJulesClient: () => ({
    listSessions: vi.fn().mockResolvedValue({
      sessions: [
        { name: "sessions/s-1", id: "s-1", title: "Test Session", state: "IN_PROGRESS" },
        { name: "sessions/plan-1", id: "plan-1", title: "Plan Review", state: "AWAITING_PLAN_APPROVAL" },
      ]
    })
  }),
  getSessionId: (s: { id?: string; name: string }) => s.id || s.name.split("/").pop() || ""
}))

// Mock DOM methods for cmdk
beforeEach(() => {
  pushMock.mockReset()
  window.HTMLElement.prototype.scrollIntoView = vi.fn()
  window.HTMLElement.prototype.releasePointerCapture = vi.fn()
  window.HTMLElement.prototype.hasPointerCapture = vi.fn()
})

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
        },
    },
})

describe("CommandMenu", () => {
  it("opens on Cmd+K and displays sessions and workflow items", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CommandMenu />
      </QueryClientProvider>
    )

    // Simulate Cmd+K
    fireEvent.keyDown(document, { key: "k", metaKey: true })

    // Check static items
    expect(screen.getByPlaceholderText("Type a command or search...")).toBeInTheDocument()
    expect(screen.getByText("Inbox")).toBeInTheDocument()
    expect(screen.getByText("Jump to NeedsYou")).toBeInTheDocument()
    expect(screen.getByText("Bulk note visible NeedsYou")).toBeInTheDocument()

    // Workflows are always visible now that the feature-gate system was removed.
    expect(screen.getByText("Test Workflow")).toBeInTheDocument()

    // Check dynamic sessions (from query mock)
    await waitFor(() => {
        expect(screen.getByText("Test Session")).toBeInTheDocument()
    })
  })

  it("navigates to NeedsYou and first awaiting-plan session from ops commands", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CommandMenu />
      </QueryClientProvider>
    )

    fireEvent.keyDown(document, { key: "k", metaKey: true })

    fireEvent.click(screen.getByText("Jump to NeedsYou"))
    expect(pushMock).toHaveBeenCalledWith("/inbox?column=NeedsYou")

    fireEvent.keyDown(document, { key: "k", metaKey: true })
    fireEvent.click(screen.getByText("Bulk note visible NeedsYou"))
    expect(pushMock).toHaveBeenCalledWith("/inbox?column=NeedsYou&bulk=note")

    fireEvent.keyDown(document, { key: "k", metaKey: true })
    await waitFor(() => {
      expect(screen.getByText("Approve awaiting plan")).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText("Approve awaiting plan"))
    expect(pushMock).toHaveBeenCalledWith("/sessions/plan-1")
  })

  it("does not navigate while typing a search query", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CommandMenu />
      </QueryClientProvider>
    )

    fireEvent.keyDown(document, { key: "k", metaKey: true })
    const input = screen.getByPlaceholderText("Type a command or search...")

    fireEvent.change(input, { target: { value: "settings" } })

    expect(pushMock).not.toHaveBeenCalled()
    expect(screen.getAllByText("Settings").length).toBeGreaterThan(0)
  })
})
