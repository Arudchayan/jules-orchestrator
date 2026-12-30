import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"

describe("ErrorBoundary compact variant", () => {
  it("shows compact Retry fallback when a child throws", async () => {
    const { ErrorBoundary } = await import("@/components/error-boundary")
    vi.spyOn(console, "error").mockImplementation(() => {})

    function Boom(): never {
      throw new Error("section crash")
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
