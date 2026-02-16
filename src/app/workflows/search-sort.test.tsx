import { render, screen, fireEvent } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import WorkflowsPage from "./page";

// Mock data-management
vi.mock("@/lib/data-management", () => ({
    exportWorkflow: vi.fn(),
    importWorkflow: vi.fn(),
    duplicateWorkflow: vi.fn(),
}));

// Mock the store with multiple workflows
const mockWorkflows = [
    {
        id: "wf-1",
        name: "Alpha Workflow",
        description: "A workflow starting with A",
        steps: [{ id: "s1", type: "session", config: {} }],
        createdAt: "2024-01-01T10:00:00Z",
        updatedAt: "2024-01-01T10:00:00Z",
    },
    {
        id: "wf-2",
        name: "Beta Workflow",
        description: "A workflow starting with B",
        steps: [],
        createdAt: "2024-01-02T12:00:00Z",
        updatedAt: "2024-01-02T12:00:00Z",
    },
    {
        id: "wf-3",
        name: "Gamma Workflow",
        description: "Contains secret keyword",
        steps: [
            { id: "s1", type: "session", config: {} },
            { id: "s2", type: "delay", config: {} },
        ],
        createdAt: "2024-01-03T14:00:00Z",
        updatedAt: "2024-01-03T14:00:00Z",
    },
];

vi.mock("@/lib/store", () => ({
    useAppStore: () => ({
        workflows: mockWorkflows,
        addWorkflow: vi.fn(),
        updateWorkflow: vi.fn(),
        removeWorkflow: vi.fn(),
        runWorkflow: vi.fn(),
    }),
}));

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
};

// Helper to get workflow names in rendered order
const getWorkflowNames = () => {
    return screen.getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);
};

describe("WorkflowsPage Search and Sort", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders search input and sort dropdown", () => {
        render(<WorkflowsPage />);
        expect(screen.getByPlaceholderText("Search workflows...")).toBeInTheDocument();
        expect(screen.getByText("Last Updated (Newest)")).toBeInTheDocument(); // Default sort text
    });

    it("filters workflows by name", () => {
        render(<WorkflowsPage />);

        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "Alpha" } });

        expect(screen.getByText("Alpha Workflow")).toBeInTheDocument();
        expect(screen.queryByText("Beta Workflow")).not.toBeInTheDocument();
        expect(screen.queryByText("Gamma Workflow")).not.toBeInTheDocument();
    });

    it("filters workflows by description", () => {
        render(<WorkflowsPage />);

        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "secret" } });

        expect(screen.getByText("Gamma Workflow")).toBeInTheDocument();
        expect(screen.queryByText("Alpha Workflow")).not.toBeInTheDocument();
        expect(screen.queryByText("Beta Workflow")).not.toBeInTheDocument();
    });

    it("shows no results message when search matches nothing", () => {
        render(<WorkflowsPage />);

        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "Nonexistent" } });

        expect(screen.getByText("No workflows match your search.")).toBeInTheDocument();
        expect(screen.getByText("Clear Search")).toBeInTheDocument();
    });

    it("clears search when 'Clear Search' is clicked", () => {
        render(<WorkflowsPage />);

        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "Nonexistent" } });

        const clearButton = screen.getByText("Clear Search");
        fireEvent.click(clearButton);

        expect(searchInput).toHaveValue("");
        expect(screen.getByText("Alpha Workflow")).toBeInTheDocument();
        expect(screen.getByText("Beta Workflow")).toBeInTheDocument();
    });

    it("sorts by Last Updated (Newest) by default", () => {
        render(<WorkflowsPage />);
        const names = getWorkflowNames();
        // Gamma (Jan 3), Beta (Jan 2), Alpha (Jan 1)
        expect(names).toEqual(["Gamma Workflow", "Beta Workflow", "Alpha Workflow"]);
    });
});
