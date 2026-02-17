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
        expect(screen.getByText("Alpha Workflow")).toBeInTheDocument();
        expect(screen.getByText("Beta Workflow")).toBeInTheDocument();
        expect(screen.getByText("Charlie Workflow")).toBeInTheDocument();
    });

    it("filters workflows by name", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "Alpha" } });

        expect(screen.getByText("Alpha Workflow")).toBeInTheDocument();
        expect(screen.queryByText("Beta Workflow")).not.toBeInTheDocument();
        expect(screen.queryByText("Charlie Workflow")).not.toBeInTheDocument();
    });

    it("filters workflows by description", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "Special" } });

        expect(screen.queryByText("Alpha Workflow")).not.toBeInTheDocument();
        expect(screen.queryByText("Beta Workflow")).not.toBeInTheDocument();
        expect(screen.getByText("Charlie Workflow")).toBeInTheDocument();
    });

    it("shows no results message when no match found", () => {
        render(<WorkflowsPage />);
        const searchInput = screen.getByPlaceholderText("Search workflows...");
        fireEvent.change(searchInput, { target: { value: "XYZ" } });

        expect(screen.getByText('No workflows found matching "XYZ"')).toBeInTheDocument();
    });

    it("sorts by name (default)", () => {
        render(<WorkflowsPage />);
        const items = screen.getAllByRole("heading", { level: 3 });
        expect(items[0]).toHaveTextContent("Alpha Workflow");
        expect(items[1]).toHaveTextContent("Beta Workflow");
        expect(items[2]).toHaveTextContent("Charlie Workflow");
    });
});
