import { describe, bench, expect } from "vitest";
import { vi } from "vitest";

// Mock Prisma directly so we don't need a DATABASE_URL for benchmarking
vi.mock("@/lib/db", () => {
  return {
    default: {
      workflowRun: {
        create: vi.fn().mockResolvedValue({ id: "mock-run-id" }),
        update: vi.fn().mockResolvedValue({}),
      },
      stepExecution: {
        create: vi.fn().mockResolvedValue({ id: "mock-exec-id" }),
        update: vi.fn().mockResolvedValue({}),
      },
      approvalRequest: {
        create: vi.fn().mockResolvedValue({ id: "req-1", description: "test" }),
        update: vi.fn(),
        findUnique: vi.fn().mockResolvedValue({ status: "pending" }),
      },
    },
  };
});

import { executeWorkflow, type Workflow } from "./workflow-engine";

describe("Workflow Engine - Performance", () => {
  bench("Abort during retry delay", async () => {
    const workflow: Workflow = {
      id: "wf-bench-retry",
      name: "Bench Retry Workflow",
      steps: [
        {
          id: "step-retry",
          type: "retry",
          config: {
            maxRetries: 3,
            backoffMs: 1000,
          },
        },
      ],
    };

    const controller = new AbortController();
    const executionPromise = executeWorkflow(workflow, {
      signal: controller.signal,
      onStepStart: (stepId) => {
        if (stepId === "step-retry") {
          setTimeout(() => controller.abort(), 10);
        }
      },
    });

    const result = await executionPromise;
    expect(result.status).toBe("failed");
  }, { iterations: 5, time: 500 });
});

describe("setTimeout benchmark", () => {
  bench("Promise with setTimeout", async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  bench("timers/promises setTimeout", async () => {
    const { setTimeout: setTimeoutPromise } = await import("timers/promises");
    await setTimeoutPromise(0);
  });
});
