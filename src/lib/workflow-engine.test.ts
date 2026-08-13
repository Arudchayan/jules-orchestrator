import { describe, it, expect, vi } from "vitest";
import { executeWorkflow } from "./workflow-engine";

vi.mock("@/lib/db", () => {
  return {
    default: {
      workflowRun: {
        create: vi.fn().mockResolvedValue({ id: "run-1" }),
        update: vi.fn(),
      },
      stepExecution: {
        create: vi.fn().mockResolvedValue({ id: "exec-1" }),
        update: vi.fn(),
      }
    }
  };
});

describe("executeWorkflow direct tests", () => {
  it("should immediately abort during a retry step backoff delay", async () => {
    const workflow: import("./workflow-engine").Workflow = {
      id: "wf-retry-abort",
      name: "Retry Abort",
      steps: [
        {
          id: "step-1",
          type: "retry",
          config: { maxRetries: 5, backoffMs: 10000 },
        },
      ],
    };

    const controller = new AbortController();

    // Start workflow
    const resultPromise = executeWorkflow(workflow, { signal: controller.signal });

    // Abort it quickly before 10000ms passes
    setTimeout(() => controller.abort(), 10);

    const result = await resultPromise;
    expect(result.status).toBe("failed");
    expect(result.context.errors.some((e: string) => e.includes("Workflow aborted"))).toBe(true);
  });
});
