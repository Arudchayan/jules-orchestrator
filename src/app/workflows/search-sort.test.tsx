import { render, screen, fireEvent } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import WorkflowsPage from "./page";

// Mock data-management
vi.mock("@/lib/data-management", () => ({
    exportWorkflow: vi.fn(),
    importWorkflow: vi.fn(),
    duplicateWorkflow: vi.fn(),
}));

// Durable hook mocked to "database unavailable" so this suite exercises the
// local view exactly as before (durable-view coverage lives in
// durable-view.test.tsx with the same mock set to success).
vi.mock("./hooks/use-durable-workflows", () => ({
    useDurableWorkflows: () => ({
        durableWorkflows: null,
        durableIds: new Set(),
        pendingLocal: [],
        isLoading: false,
        isError: true,
        importLocal: vi.fn(),
        isImporting: false,
    }),
}));

// Mock the store with multiple workflows
const mockWorkflows = [
    {
        id: "wf-1",
        name: "Alpha Workflow",
        description: "A test workflow",
        steps: [{}, {}], // 2 steps
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
    },
    {
        id: "wf-2",
        name: "Beta Workflow",
        description: "Another test workflow",
        steps: [{}], // 1 step
        createdAt: "2024-02-01T00:00:00Z", // newer
        updatedAt: "2024-02-01T00:00:00Z",
    },
    {
        id: "wf-3",
        name: "Charlie Workflow",
        description: "Special description",
        steps: [{}, {}, {}], // 3 steps
        createdAt: "2023-12-01T00:00:00Z", // older
        updatedAt: "2023-12-01T00:00:00Z",
    },
];

vi.mock("@/lib/store", () => ({
    useAppStore: <T,>(selector: (state: unknown) => T) => {
        const state = {
            workflows: mockWorkflows,
            addWorkflow: vi.fn(),
            updateWorkflow: vi.fn(),
            removeWorkflow: vi.fn(),
            runWorkflow: vi.fn(),
        };
        return selector(state);
    },
}));

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
};

// Mock pointer capture methods for Radix UI
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

describe("WorkflowsPage Search and Sort", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders all workflows initially", () => {
        render(<WorkflowsPage />);
        expect(screen.getByRole("heading", { name: "Alpha Workflow" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Beta Workflow" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Charlie Workflow" })).toBeInTheDocument();
    });

    it("filters workflows by name", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows by name or description");
        fireEvent.change(searchInput, { target: { value: "Alpha" } });

        expect(screen.getByRole("heading", { name: "Alpha Workflow" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Beta Workflow" })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Charlie Workflow" })).not.toBeInTheDocument();
    });

    it("filters workflows by description", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows by name or description");
        fireEvent.change(searchInput, { target: { value: "Special" } });

        expect(screen.queryByRole("heading", { name: "Alpha Workflow" })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Beta Workflow" })).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Charlie Workflow" })).toBeInTheDocument();
    });

    it("shows no results message when no match found", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows by name or description");
        fireEvent.change(searchInput, { target: { value: "XYZ" } });

        expect(screen.getByText('No workflows match this search')).toBeInTheDocument();
    });

    it("sorts by name (default)", () => {
        render(<WorkflowsPage />);
        const items = screen.getAllByRole("heading", { level: 3 });
        expect(items[0]).toHaveTextContent("Alpha Workflow");
        expect(items[1]).toHaveTextContent("Beta Workflow");
        expect(items[2]).toHaveTextContent("Charlie Workflow");
    });

    it("sorts by date created (newest first)", () => {
        render(<WorkflowsPage />);
        const sortSelect = screen.getByRole("combobox");
        // Radix UI Select is tricky to test with fireEvent directly,
        // but let's try opening it and clicking the option if possible,
        // or just assume the component logic works if we could trigger the state change.
        // For integration test, we simulate user interaction.

        // Open the select
        fireEvent.click(sortSelect);

        // Click the option "Date Created"
        const option = screen.getByText("Date Created");
        fireEvent.click(option);

        const items = screen.getAllByRole("heading", { level: 3 });
        // Expected order: Beta (Feb 2024), Alpha (Jan 2024), Charlie (Dec 2023)
        expect(items[0]).toHaveTextContent("Beta Workflow");
        expect(items[1]).toHaveTextContent("Alpha Workflow");
        expect(items[2]).toHaveTextContent("Charlie Workflow");
    });
});
