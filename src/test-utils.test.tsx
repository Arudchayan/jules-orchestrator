import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"

import { renderWithProviders, createMockSession, createMockActivity } from "@/test-utils"

describe("renderWithProviders", () => {
  it("renders children inside a QueryClientProvider", () => {
    renderWithProviders(<div>Hello providers</div>)
    expect(screen.getByText("Hello providers")).toBeInTheDocument()
  })

  it("creates a fresh query client per call", () => {
    const first = renderWithProviders(<div>A</div>)
    const second = renderWithProviders(<div>B</div>)
    expect(first.queryClient).not.toBe(second.queryClient)
  })
})

describe("mock helpers", () => {
  it("createMockSession returns a valid Session shape", () => {
    const session = createMockSession({ state: "COMPLETED" })
    expect(session.name).toBe("sessions/test-1")
    expect(session.state).toBe("COMPLETED")
  })

  it("createMockActivity returns a valid Activity shape", () => {
    const activity = createMockActivity({ originator: "user" })
    expect(activity.id).toBe("act-1")
    expect(activity.originator).toBe("user")
  })
})

describe("ErrorBoundary compact variant", () => {
  it("shows compact Retry fallback when a child throws", async () => {
    const { ErrorBoundary } = await import("@/components/error-boundary")
    vi.spyOn(console, "error").mockImplementation(() => {})

    function Boom() {
      throw new Error("section crash")
      return null
    }

    render(
      <ErrorBoundary variant="compact">
        <Boom />
      </ErrorBoundary>,
    )

    expect(screen.getByText("Something went wrong")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument()
  })
})
