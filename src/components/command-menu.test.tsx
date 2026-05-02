import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { vi, describe, it, expect, beforeEach } from "vitest"
import { CommandMenu } from "./command-menu"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// Mock imports
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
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

vi.mock("@/lib/jules-api", () => ({
  getJulesClient: () => ({
    listSessions: vi.fn().mockResolvedValue({
      sessions: [
        { name: "sessions/s-1", id: "s-1", title: "Test Session" }
      ]
    })
  }),
  getSessionId: (s: { id?: string; name: string }) => s.id || s.name.split("/").pop() || ""
}))

// Mock DOM methods for cmdk
beforeEach(() => {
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
  it("opens on Cmd+K and displays sessions/workflows", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CommandMenu />
      </QueryClientProvider>
    )

    // Simulate Cmd+K
    fireEvent.keyDown(document, { key: "k", metaKey: true })

    // Check static items
    expect(screen.getByPlaceholderText("Type a command or search...")).toBeInTheDocument()
    expect(screen.getByText("Dashboard")).toBeInTheDocument()

    // Check dynamic workflows (from store mock)
    expect(screen.getByText("Test Workflow")).toBeInTheDocument()

    // Check dynamic sessions (from query mock)
    await waitFor(() => {
        expect(screen.getByText("Test Session")).toBeInTheDocument()
    })
  })
})
