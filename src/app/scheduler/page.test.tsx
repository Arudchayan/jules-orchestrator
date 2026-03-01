import { render, screen, fireEvent, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import SchedulerPage from "./page";

// Mock sonner
vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
        promise: vi.fn((promise) => promise),
    },
}));

// Mock the store
const mockAddScheduledJob = vi.fn();
const mockUpdateScheduledJob = vi.fn();
const mockRemoveScheduledJob = vi.fn();
const mockRunWorkflow = vi.fn();

const mockWorkflows = [
    {
        id: "wf-1",
        name: "Test Workflow",
    },
];

const mockScheduledJobs = [
    {
        id: "job-1",
        workflowId: "wf-1",
        cron: "0 0 * * *",
        enabled: true,
        nextRun: "2024-01-01T00:00:00Z",
    },
];

vi.mock("@/lib/store", () => ({
    useAppStore: () => ({
        scheduledJobs: mockScheduledJobs,
        workflows: mockWorkflows,
        addScheduledJob: mockAddScheduledJob,
        updateScheduledJob: mockUpdateScheduledJob,
        removeScheduledJob: mockRemoveScheduledJob,
        runWorkflow: mockRunWorkflow,
    }),
}));

describe("SchedulerPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders scheduled jobs", () => {
        render(<SchedulerPage />);
        expect(screen.getByText("Test Workflow")).toBeInTheDocument();
        expect(screen.getByText("0 0 * * *")).toBeInTheDocument();
    });

    it("opens edit form with pre-filled data when edit is clicked", () => {
        render(<SchedulerPage />);

        const editBtn = screen.getByRole("button", { name: "Edit Job" });
        fireEvent.click(editBtn);

        expect(screen.getByText("Edit Scheduled Job")).toBeInTheDocument();
        // Check input values
        expect(screen.getByDisplayValue("0 0 * * *")).toBeInTheDocument();
    });

    it("updates job when update button is clicked", () => {
        render(<SchedulerPage />);

        // Click edit
        const editBtn = screen.getByRole("button", { name: "Edit Job" });
        fireEvent.click(editBtn);

        // Change cron
        const cronInput = screen.getByDisplayValue("0 0 * * *");
        fireEvent.change(cronInput, { target: { value: "5 * * * *" } });

        // Click Update
        const updateBtn = screen.getByRole("button", { name: "Update Job" });
        fireEvent.click(updateBtn);

        expect(mockUpdateScheduledJob).toHaveBeenCalledWith(
            "job-1",
            expect.objectContaining({
                cron: "5 * * * *",
            })
        );
    });

    it("runs workflow when run now is clicked", async () => {
        render(<SchedulerPage />);

        const runBtn = screen.getByRole("button", { name: "Run Workflow Now" });
        await act(async () => {
            fireEvent.click(runBtn);
        });

        expect(mockRunWorkflow).toHaveBeenCalledWith("wf-1");
    });
});
