import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import WorkflowsPage from "./page";

// Mock data-management
const mockDuplicateWorkflow = vi.fn();
vi.mock("@/lib/data-management", () => ({
    exportWorkflow: vi.fn(),
    importWorkflow: vi.fn(),
    duplicateWorkflow: (...args: unknown[]) => {
        mockDuplicateWorkflow(...args);
        return { success: true, message: "Workflow duplicated successfully." };
    },
}));

// Mock the store
const mockRemoveWorkflow = vi.fn();
const mockWorkflows = [
    {
        id: "wf-1",
        name: "Test Workflow",
        description: "A test workflow",
        steps: [],
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
    },
];

vi.mock("@/lib/store", () => ({
    useAppStore: <T,>(selector: (state: unknown) => T) => {
        const state = {
            workflows: mockWorkflows,
            addWorkflow: vi.fn(),
            updateWorkflow: vi.fn(),
            removeWorkflow: mockRemoveWorkflow,
            runWorkflow: vi.fn(),
        };
        return selector(state);
    },
}));

// Mock ResizeObserver which is often needed for layout components
global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
};

describe("WorkflowsPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders workflows", () => {
        render(<WorkflowsPage />);
        expect(screen.getByText("Test Workflow")).toBeInTheDocument();
    });

    it("has accessible buttons", () => {
        render(<WorkflowsPage />);

        expect(screen.getByRole("button", { name: "Delete workflow" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Duplicate workflow" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Visual editor" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Run History" })).toHaveAttribute("href", "/automation/runs");
        expect(screen.getByRole("button", { name: "Run workflow" })).toBeInTheDocument();
    });

    it("duplicates workflow when duplicate is clicked", async () => {
        render(<WorkflowsPage />);

        const duplicateBtn = screen.getByRole("button", { name: "Duplicate workflow" });
        fireEvent.click(duplicateBtn);

        await waitFor(() => {
            expect(mockDuplicateWorkflow).toHaveBeenCalledWith(expect.objectContaining({
                id: "wf-1",
            }));
        });
    });

    it("opens confirmation dialog when delete is clicked", async () => {
        render(<WorkflowsPage />);

        const deleteBtn = screen.getByRole("button", { name: "Delete workflow" });
        fireEvent.click(deleteBtn);

        await waitFor(() => {
            expect(screen.getByText("Delete Workflow?")).toBeInTheDocument();
            expect(
                screen.getByText(
                    "This action cannot be undone. This will permanently delete the workflow and all its steps."
                )
            ).toBeInTheDocument();
        });
    });

    it("deletes workflow when confirmed", async () => {
        render(<WorkflowsPage />);

        const deleteBtn = screen.getByRole("button", { name: "Delete workflow" });
        fireEvent.click(deleteBtn);

        await waitFor(() => {
            expect(screen.getByText("Delete Workflow?")).toBeInTheDocument();
        });

        const confirmBtn = screen.getByRole("button", { name: "Delete" });
        fireEvent.click(confirmBtn);

        expect(mockRemoveWorkflow).toHaveBeenCalledWith("wf-1");
    });

    it("does not delete workflow when cancelled", async () => {
        render(<WorkflowsPage />);

        const deleteBtn = screen.getByRole("button", { name: "Delete workflow" });
        fireEvent.click(deleteBtn);

        await waitFor(() => {
            expect(screen.getByText("Delete Workflow?")).toBeInTheDocument();
        });

        const cancelBtn = screen.getByRole("button", { name: "Cancel" });
        fireEvent.click(cancelBtn);

        expect(mockRemoveWorkflow).not.toHaveBeenCalled();
    });
});
