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

// Mock PresenceAvatars
vi.mock("@/components/presence-avatars", () => ({
  PresenceAvatars: () => <div data-testid="presence-avatars">Avatars</div>,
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
    onSimulate: vi.fn(),
    onDelete: vi.fn(),
    onExport: vi.fn(),
    onDuplicate: vi.fn(),
    onAddStep: vi.fn(),
    onEditStep: vi.fn(),
    onRemoveStep: vi.fn(),
  }

  it("renders workflow details correctly", () => {
    render(<WorkflowCard {...defaultProps} />)

    expect(screen.getByText("Test Workflow")).toBeDefined()
    expect(screen.getByText(/2 steps/)).toBeDefined()
    expect(screen.getByTestId("presence-avatars")).toBeDefined()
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

  it("displays simulated output when provided", () => {
    const simulatedOutput = {
      lines: ["Step 1 success", "Step 2 success"],
      finishedAt: "2023-01-01T00:00:00Z",
    }
    render(<WorkflowCard {...defaultProps} simulatedOutput={simulatedOutput} />)

    expect(screen.getByText(/Simulated Output/)).toBeDefined()
    expect(screen.getByText(/Step 1 success/)).toBeDefined()
  })

  it("calls onSimulate when simulate button is clicked", () => {
    render(<WorkflowCard {...defaultProps} />)

    const simulateButton = screen.getByRole("button", { name: /simulate workflow/i })
    fireEvent.click(simulateButton)

    expect(defaultProps.onSimulate).toHaveBeenCalledWith(mockWorkflow)
  })
})
