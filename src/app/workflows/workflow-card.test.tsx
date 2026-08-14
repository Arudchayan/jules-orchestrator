import { render, screen, fireEvent } from "@testing-library/react"
import { vi, describe, it, expect } from "vitest"
import { WorkflowCard } from "./workflow-card"
import type { Workflow } from "@/lib/store"

// Mock next/link
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

describe("WorkflowCard", () => {
  const mockWorkflow: Workflow = {
    id: "wf-1",
    name: "Test Workflow",
    description: "A test workflow",
    steps: [
      { id: "s1", type: "session", config: {} },
      { id: "s2", type: "delay", config: {} },
    ],
    createdAt: "2023-01-01T00:00:00Z",
    updatedAt: "2023-01-01T00:00:00Z",
  }

  const defaultProps = {
    workflow: mockWorkflow,
    isEditing: false,
    onRun: vi.fn(),
    onDelete: vi.fn(),
    onExport: vi.fn(),
    onDuplicate: vi.fn(),
    onAddStep: vi.fn(),
    onEditStep: vi.fn(),
    onRemoveStep: vi.fn(),
  }

  it("renders workflow details correctly", () => {
    render(<WorkflowCard {...defaultProps} />)

    expect(screen.getAllByText("Test Workflow").length).toBeGreaterThan(0)
    expect(screen.getByText(/2 steps/)).toBeDefined()
  })

  it("calls onRun when run button is clicked", () => {
    render(<WorkflowCard {...defaultProps} />)

    const runButton = screen.getByRole("button", { name: /run workflow/i })
    fireEvent.click(runButton)

    expect(defaultProps.onRun).toHaveBeenCalledWith("wf-1")
  })

  it("calls onDelete when delete button is clicked", () => {
    render(<WorkflowCard {...defaultProps} />)

    const deleteButton = screen.getByRole("button", { name: /delete workflow/i })
    fireEvent.click(deleteButton)

    expect(defaultProps.onDelete).toHaveBeenCalledWith("wf-1")
  })

  it("displays run status message when provided", () => {
    const runStatus = { state: "running" as const, message: "Running step 1..." }
    render(<WorkflowCard {...defaultProps} runStatus={runStatus} />)

    expect(screen.getByText("Running step 1...")).toBeDefined()
  })

  it("does not render workflow simulation controls", () => {
    render(<WorkflowCard {...defaultProps} />)

    expect(screen.queryByRole("button", { name: /^simulate$/i })).toBeNull()
    expect(screen.queryByText(/Simulated Output/)).toBeNull()
  })
})
