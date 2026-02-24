import { describe, it, expect, vi, beforeEach } from "vitest";
import { executeWorkflow, type Workflow } from "./workflow-engine";

// Mock Prisma
vi.mock("@/lib/db", () => {
  return {
    default: {
      workflowRun: {
        create: vi.fn().mockResolvedValue({ id: "run-1" }),
        update: vi.fn().mockResolvedValue({}),
      },
      stepExecution: {
        create: vi.fn().mockResolvedValue({ id: "exec-1" }),
        update: vi.fn().mockResolvedValue({}),
      },
      session: {
        create: vi.fn(),
      }
    }
  };
});

// Hoisted mock
const { mockSafeFetch } = vi.hoisted(() => ({ mockSafeFetch: vi.fn() }));

// Mock Security
vi.mock("@/lib/security", () => ({
  validateUrlSafety: vi.fn().mockResolvedValue(true),
  safeFetch: mockSafeFetch,
}));

// Mock jules-api
vi.mock("./jules-api", () => ({
  getJulesClient: vi.fn(),
  getSessionId: vi.fn(),
}));

// Mock notifications
vi.mock("./integrations/notifications", () => ({
  notify: vi.fn(),
}));

describe("Workflow Engine Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should use safeFetch for webhook steps (SSRF protection)", async () => {
    const workflow: Workflow = {
      id: "wf-1",
      name: "Security Test Workflow",
      steps: [
        {
          id: "step-1",
          type: "webhook",
          config: {
            url: "http://safe.com/resource",
            method: "GET",
          },
        },
      ],
    };

    // Mock safeFetch success
    mockSafeFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
      text: async () => "",
    });

    await executeWorkflow(workflow);

    // Verify safeFetch was used instead of global fetch
    expect(mockSafeFetch).toHaveBeenCalledWith(
      "http://safe.com/resource",
      expect.objectContaining({
        method: "GET",
      })
    );
  });
});
