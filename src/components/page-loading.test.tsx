import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"

import { PageLoading } from "./page-loading"

describe("PageLoading", () => {
  it("renders the shared loading container and skeleton items", () => {
    const { container } = render(<PageLoading />)

    expect(screen.getByLabelText("Loading")).toHaveAttribute("aria-busy", "true")
    expect(container.querySelectorAll(".skeleton-shimmer")).toHaveLength(5)
  })
})
