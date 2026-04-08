import { render, screen, cleanup } from "@testing-library/react";
import { vi, describe, bench, afterEach } from "vitest";
import SchedulerPage from "./page";

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
        promise: vi.fn((promise) => promise),
    },
}));

const mockWorkflows = Array.from({ length: 10 }, (_, i) => ({
    id: `wf-${i}`,
    name: `Test Workflow ${i}`,
}));

const mockScheduledJobs = Array.from({ length: 100 }, (_, i) => ({
    id: `job-${i}`,
    workflowId: `wf-${i % 10}`,
    cron: "0 0 * * *",
    enabled: true,
    nextRun: "2024-01-01T00:00:00Z",
    runHistory: Array.from({ length: 5 }, (_, j) => ({
        timestamp: new Date().toISOString(),
        status: "success",
        message: "ok",
    })),
}));

vi.mock("@/lib/store", () => ({
    useAppStore: () => ({
        scheduledJobs: mockScheduledJobs,
        workflows: mockWorkflows,
        addScheduledJob: vi.fn(),
        updateScheduledJob: vi.fn(),
        removeScheduledJob: vi.fn(),
        runWorkflow: vi.fn(),
    }),
}));

describe("SchedulerPage Render Benchmark", () => {
    afterEach(() => {
        cleanup();
    });

    bench("render with 100 jobs", () => {
        render(<SchedulerPage />);
    });
});
