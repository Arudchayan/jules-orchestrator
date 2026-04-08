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
    },
  };
});

import { executeWorkflow, type Workflow } from "./workflow-engine";

describe("Workflow Engine - Abort Delay Performance", () => {
  bench("Abort during retry delay", async () => {
    const start = performance.now();
    // Setup a workflow that fails and triggers a retry backoff
    const workflow: Workflow = {
      id: "wf-bench-retry",
      name: "Bench Retry Workflow",
      steps: [
        {
          id: "step-retry",
          type: "retry",
          config: {
            maxRetries: 3,
            backoffMs: 1000, // 1 second backoff
          },
        },
      ],
    };

    // Use AbortController to abort the workflow during the delay
    const controller = new AbortController();

    // Start the workflow execution
    const executionPromise = executeWorkflow(workflow, {
      signal: controller.signal,
      onStepStart: (stepId) => {
        if (stepId === "step-retry") {
          // Abort after a small delay (to let the first attempt fail and start sleeping)
          setTimeout(() => controller.abort(), 10);
        }
      },
    });

    // Await the execution
    const result = await executionPromise;

    const end = performance.now();

    // The result should be a failure because it was aborted
    expect(result.status).toBe("failed");
    expect(result.context.errors.some((e: string) => e.includes("Workflow aborted"))).toBe(true);

    // Baseline: this bench will take ~1000ms because it doesn't abort correctly.
    // Optimization: it will drop to ~10ms.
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
