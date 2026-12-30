import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { Key, ShieldAlert } from "lucide-react"

import { SettingsCardTitle } from "./settings-card-title"

describe("SettingsCardTitle", () => {
  it("renders the primary tone with the icon badge", () => {
    const { container } = render(<SettingsCardTitle icon={Key}>Jules key</SettingsCardTitle>)

    expect(screen.getByText("Jules key")).toBeInTheDocument()
    expect(container.querySelector(".bg-primary\\/10")).not.toBeNull()
    expect(container.querySelector(".text-primary")).not.toBeNull()
  })

  it("renders warning tone classes for warning sections", () => {
    const { container } = render(
      <SettingsCardTitle icon={ShieldAlert} tone="warning">Threat readiness</SettingsCardTitle>,
    )

    expect(screen.getByText("Threat readiness")).toBeInTheDocument()
    expect(container.querySelector(".bg-warning\\/10")).not.toBeNull()
    expect(container.querySelector(".text-warning")).not.toBeNull()
  })
})
