import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { vi, describe, it, expect, beforeEach, afterEach, Mock } from "vitest"
import WorkflowsPage from "./page"
import { useAppStore } from "@/lib/store"
import { toast } from "sonner"

// Mock dependencies
vi.mock("lucide-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("lucide-react")>()
  return {
    ...actual,
    GitBranch: () => <div />,
    Plus: () => <div />,
    Upload: () => <div />,
    Search: () => <div />,
    Sparkles: () => <div />,
    X: () => <div />,
  }
})

vi.mock("@/components/ui/spinner", () => ({
  Spinner: () => <div data-testid="spinner" />,
}))

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock("@/lib/data-management", () => ({
  exportWorkflow: vi.fn(),
  importWorkflow: vi.fn(),
  duplicateWorkflow: vi.fn(),
}))

vi.mock("@/lib/store", () => ({
  useAppStore: vi.fn(),
}))

// Mock components that might cause issues
vi.mock("@/components/page-header", () => ({
  PageHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock("@/components/empty-state", () => ({
  EmptyState: ({ action }: { action: React.ReactNode }) => <div>{action}</div>,
}))

vi.mock("./workflow-card", () => ({
  WorkflowCard: () => <div>WorkflowCard</div>,
}))

describe("WorkflowsPage AI Generation", () => {
  const mockAddWorkflow = vi.fn()

  beforeEach(() => {
    vi.resetAllMocks()

    // Default store mock
    ;(useAppStore as unknown as Mock).mockImplementation((selector) => {
      const state = {
        workflows: [],
        addWorkflow: mockAddWorkflow,
        updateWorkflow: vi.fn(),
        removeWorkflow: vi.fn(),
        runWorkflow: vi.fn(),
      }
      return selector(state)
    })

    // Mock global fetch
    global.fetch = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("calls the AI API and adds a workflow on success", async () => {
    render(<WorkflowsPage />)

    // Open create dialog
    // The component renders EmptyState when workflows is empty, and PageHeader.
    // Both have buttons. But since we mocked EmptyState and PageHeader, we need to make sure the text "New Workflow" is visible.
    // In PageHeader mock: <div>{children}</div> so children are rendered.
    // The "New Workflow" button is passed as children to PageHeader.

    const newWorkflowBtn = screen.getAllByText(/New Workflow/i)[0]
    fireEvent.click(newWorkflowBtn)

    // Fill description
    const descriptionInput = screen.getByPlaceholderText(/Describe the orchestration you want to automate/i)
    fireEvent.change(descriptionInput, { target: { value: "Create a session to fix bugs" } })

    // Mock API response
    const mockWorkflow = {
      name: "Fix Bugs Workflow",
      steps: [{ id: "step-1", type: "session", config: { prompt: "Fix bugs" } }],
    }

    ;(global.fetch as Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, workflow: mockWorkflow }),
    })

    // Click Generate
    const generateBtn = screen.getByText(/Generate with AI/i)
    fireEvent.click(generateBtn)

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("/api/workflows/nlp", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "",
          description: "Create a session to fix bugs",
        }),
      }))
    })

    await waitFor(() => {
      expect(mockAddWorkflow).toHaveBeenCalledWith(expect.objectContaining({
        name: "Fix Bugs Workflow",
        description: "Create a session to fix bugs",
        steps: mockWorkflow.steps,
      }))
    })

    expect(toast.success).toHaveBeenCalledWith("Workflow generated successfully!")
  })

  it("handles API errors gracefully", async () => {
    render(<WorkflowsPage />)

    // Open create dialog
    const newWorkflowBtn = screen.getAllByText(/New Workflow/i)[0]
    fireEvent.click(newWorkflowBtn)

    // Fill description
    fireEvent.change(screen.getByPlaceholderText(/Describe the orchestration you want to automate/i), {
      target: { value: "Bad request" }
    })

    // Mock API error
    ;(global.fetch as Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Something went wrong" }),
    })

    // Click Generate
    fireEvent.click(screen.getByText(/Generate with AI/i))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Something went wrong")
    })

    expect(mockAddWorkflow).not.toHaveBeenCalled()
  })
})
