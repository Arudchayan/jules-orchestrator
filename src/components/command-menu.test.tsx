import { render, fireEvent, screen, waitFor } from "@testing-library/react"
import { vi, describe, it, expect, beforeEach } from "vitest"
import { CommandMenu } from "./command-menu"

// Mock useRouter
const mockPush = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

// Mock useAppStore
const mockSetTheme = vi.fn()
vi.mock("@/lib/store", () => ({
  useAppStore: () => ({
    setTheme: mockSetTheme,
  }),
}))

// Mock ResizeObserver which is needed by Radix/cmdk
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Mock scrollIntoView
window.HTMLElement.prototype.scrollIntoView = vi.fn()
window.HTMLElement.prototype.releasePointerCapture = vi.fn()
window.HTMLElement.prototype.hasPointerCapture = vi.fn()

describe("CommandMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("opens when Cmd+K is pressed", async () => {
    render(<CommandMenu />)

    // Initially closed (dialog content not in document)
    expect(screen.queryByPlaceholderText("Type a command or search...")).not.toBeInTheDocument()

    // Press Cmd+K
    fireEvent.keyDown(document, { key: "k", metaKey: true })

    // Should be open now
    await waitFor(() => {
        expect(screen.getByPlaceholderText("Type a command or search...")).toBeInTheDocument()
    })
  })

  it("renders navigation items", async () => {
    render(<CommandMenu />)
    fireEvent.keyDown(document, { key: "k", metaKey: true })

    await waitFor(() => {
        expect(screen.getByText("Dashboard")).toBeInTheDocument()
        expect(screen.getByText("Sessions")).toBeInTheDocument()
        expect(screen.getByText("Workflows")).toBeInTheDocument()
    })
  })

  it("navigates when item is selected", async () => {
    render(<CommandMenu />)
    fireEvent.keyDown(document, { key: "k", metaKey: true })

    await waitFor(() => {
        const dashboardItem = screen.getByText("Dashboard")
        fireEvent.click(dashboardItem)
    })

    expect(mockPush).toHaveBeenCalledWith("/")
  })
})
