import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import WorkflowsPage from "./page";

vi.mock("@/lib/data-management", () => ({
    exportWorkflow: vi.fn(),
    importWorkflow: vi.fn(),
    duplicateWorkflow: vi.fn(() => ({ success: true, message: "ok" })),
}));

const localWorkflows = [
    {
        id: "local-1",
        name: "Local Only",
        description: "browser-only",
        steps: [],
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
    },
];

const durableWorkflows = [
    {
        id: "durable-1",
        name: "Durable Nightly",
        description: "from prisma",
        steps: [],
        createdAt: "2024-02-01T00:00:00Z",
        updatedAt: "2024-02-01T00:00:00Z",
    },
];

const mockImportLocal = vi.fn();

vi.mock("./hooks/use-durable-workflows", () => ({
    useDurableWorkflows: () => ({
        durableWorkflows,
        durableIds: new Set(["durable-1"]),
        pendingLocal: localWorkflows,
        isLoading: false,
        isError: false,
        importLocal: (...args: unknown[]) => mockImportLocal(...args),
        isImporting: false,
    }),
}));

vi.mock("@/lib/store", () => ({
    useAppStore: <T,>(selector: (state: unknown) => T) => {
        const state = {
            workflows: localWorkflows,
            addWorkflow: vi.fn(),
            setWorkflows: vi.fn(),
            updateWorkflow: vi.fn(),
            removeWorkflow: vi.fn(),
        };
        return selector(state);
    },
}));

global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
};

describe("WorkflowsPage durable view", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockImportLocal.mockResolvedValue({ imported: 1, skippedNoMappableSteps: 0, failed: 0 });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    });

    it("shows the durable list with an import affordance for pending local", () => {
        render(<WorkflowsPage />);
        expect(screen.getByText("Showing durable workflows")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Durable Nightly" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Local Only" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Import 1 local" })).toBeInTheDocument();
    });

    it("imports pending local workflows on click", async () => {
        render(<WorkflowsPage />);
        fireEvent.click(screen.getByRole("button", { name: "Import 1 local" }));
        await waitFor(() => expect(mockImportLocal).toHaveBeenCalledTimes(1));
    });

    it("switches to the local view", () => {
        render(<WorkflowsPage />);
        fireEvent.click(screen.getByRole("button", { name: "Switch to local view" }));
        expect(screen.getByText("Showing local workflows")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Local Only" })).toBeInTheDocument();
    });

    it("starts durable workflows through the automation API runs", async () => {
        const fetchMock = vi.fn(async (url: unknown) => ({
            ok: true,
            json: async () => ({
                run: { id: "run-9", status: "pending", startedAt: "2026-07-25T06:00:00.000Z" },
            }),
        }));
        vi.stubGlobal("fetch", fetchMock);
        render(<WorkflowsPage />);

        fireEvent.click(screen.getByRole("button", { name: /Run workflow/i }));

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                "/api/automation/workflows/durable-1/runs",
                expect.objectContaining({
                    method: "POST",
                    body: JSON.stringify({
                        trigger: "manual",
                        payload: { source: "workflows-page" },
                    }),
                }),
            );
        });
    });

    it("refuses Run for local-only workflows with an honest message", async () => {
        render(<WorkflowsPage />);
        fireEvent.click(screen.getByRole("button", { name: "Switch to local view" }));
        fireEvent.click(screen.getByRole("button", { name: /Run workflow/i }));
        await waitFor(() =>
            expect(
                screen.getAllByText("Import this workflow to the database before running it.").length,
            ).toBeGreaterThan(0),
        );
    });
});
