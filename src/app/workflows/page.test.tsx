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

const mockFetch = vi.fn();

// Mock the store
const mockRemoveWorkflow = vi.fn();
const mockRunWorkflow = vi.fn();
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
            runWorkflow: mockRunWorkflow,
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
        mockFetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                run: {
                    id: "run-1",
                    status: "pending",
                    startedAt: "2026-07-25T06:00:00.000Z",
                },
            }),
        });
        vi.stubGlobal("fetch", mockFetch);
    });

    it("renders workflows", () => {
        render(<WorkflowsPage />);
        expect(screen.getByRole("heading", { name: "Test Workflow" })).toBeInTheDocument();
    });

    it("has accessible buttons", () => {
        render(<WorkflowsPage />);

        expect(screen.getByRole("button", { name: /Delete workflow/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Duplicate workflow/i })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Visual editor/i })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Run History" })).toHaveAttribute("href", "/automation/runs");
        expect(screen.getByRole("button", { name: /Run workflow/i })).toBeInTheDocument();
    });

    it("surfaces migration and dry-run actions for local workflows", () => {
        render(<WorkflowsPage />);

        expect(screen.getByText(/durable prisma automation required/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Dry run/i })).toBeInTheDocument();
    });

    it("starts workflows through durable automation API runs", async () => {
        render(<WorkflowsPage />);

        fireEvent.click(screen.getByRole("button", { name: /Run workflow/i }));

        await waitFor(() => {
            expect(mockFetch).toHaveBeenCalledWith(
                "/api/automation/workflows/wf-1/runs",
                expect.objectContaining({
                    method: "POST",
                    body: JSON.stringify({
                        trigger: "manual",
                        payload: { source: "workflows-page" },
                    }),
                }),
            );
        });
        expect(mockRunWorkflow).not.toHaveBeenCalled();
    });

    it("duplicates workflow when duplicate is clicked", async () => {
        render(<WorkflowsPage />);

        const duplicateBtn = screen.getByRole("button", { name: /Duplicate workflow/i });
        fireEvent.click(duplicateBtn);

        await waitFor(() => {
            expect(mockDuplicateWorkflow).toHaveBeenCalledWith(expect.objectContaining({
                id: "wf-1",
            }));
        });
    });

    it("opens confirmation dialog when delete is clicked", async () => {
        render(<WorkflowsPage />);

        const deleteBtn = screen.getByRole("button", { name: /Delete workflow/i });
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

        const deleteBtn = screen.getByRole("button", { name: /Delete workflow/i });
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

        const deleteBtn = screen.getByRole("button", { name: /Delete workflow/i });
        fireEvent.click(deleteBtn);

        await waitFor(() => {
            expect(screen.getByText("Delete Workflow?")).toBeInTheDocument();
        });

        const cancelBtn = screen.getByRole("button", { name: "Cancel" });
        fireEvent.click(cancelBtn);

        expect(mockRemoveWorkflow).not.toHaveBeenCalled();
    });
});
