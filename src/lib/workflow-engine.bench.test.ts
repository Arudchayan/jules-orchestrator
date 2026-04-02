import { bench, describe, vi } from "vitest";
import { executeWorkflow } from "./workflow-engine";
import type { Workflow } from "./workflow-engine";
import prisma from "@/lib/db";
import { approvalEvents } from "./events";

// Mock the dependencies
let attempt = 0;
vi.mock("@/lib/db", () => ({
  default: {
    approvalRequest: {
      create: vi.fn().mockResolvedValue({ id: "req-1", description: "test" }),
      update: vi.fn(),
      findUnique: vi.fn().mockImplementation(() => {
        // Return pending for a while, then approved
        attempt++;
        if (attempt > 3) { // Force polling to happen 3 times
          return Promise.resolve({ status: "approved", actions: [{ userId: "user-1" }] });
        }
        return Promise.resolve({ status: "pending" });
      }),
    },
    stepExecution: {
      create: vi.fn().mockResolvedValue({ id: "exec-1" }),
      update: vi.fn(),
    },
    workflowRun: {
      create: vi.fn().mockResolvedValue({ id: "run-1" }),
      update: vi.fn(),
    },
  },
}));

vi.mock("./integrations/notifications", () => ({
  notify: vi.fn().mockResolvedValue(true),
}));

describe("Workflow Engine - Approval Execution", () => {
  const mockWorkflow: Workflow = {
    id: "wf-1",
    name: "Approval Workflow",
    steps: [
      {
        id: "step-1",
        type: "approval",
        config: { timeoutMinutes: 60, message: "Approve this?" },
      },
    ],
  };

  bench("approval step execution polling delay", async () => {
    attempt = 0;

    // In optimized version with events, we fire event after small delay
    const timer = setTimeout(() => {
      // For pub/sub path
      approvalEvents.emit("approval:req-1", { status: "approved", userId: "user-1" });
    }, 10);

    // In unoptimized code this will poll 3 times with 5s delays!
    const result = await executeWorkflow(mockWorkflow);
    clearTimeout(timer);
  }, { time: 50 });
});
