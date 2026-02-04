import { describe, it, expect, vi, beforeEach, type MockedFunction } from "vitest";
import { executeWorkflow, type Workflow } from "./workflow-engine";

// Mock Prisma
vi.mock("@/lib/db", () => {
  return {
    default: {
      workflowRun: {
        create: vi.fn().mockResolvedValue({ id: "run-1" }),
        update: vi.fn().mockResolvedValue({}),
      },
      dailyAnalytics: {
        findUnique: vi.fn().mockResolvedValue({ estimatedCost: 0 }),
      },
      stepExecution: {
        create: vi.fn().mockResolvedValue({ id: "exec-1" }),
        update: vi.fn().mockResolvedValue({}),
      },
      // jules-api might be used implicitly if not mocked fully
      session: {
        create: vi.fn(),
      }
    }
  };
});

// Mock Security
vi.mock("@/lib/security", () => ({
  validateUrlSafety: vi.fn().mockResolvedValue(true),
}));

// Mock jules-api to avoid errors if imported
vi.mock("./jules-api", () => ({
  getJulesClient: vi.fn(),
  getSessionId: vi.fn(),
}));

// Mock notifications
vi.mock("./integrations/notifications", () => ({
  notify: vi.fn(),
}));


// Mock Global Fetch
global.fetch = vi.fn();
const mockedFetch = global.fetch as MockedFunction<typeof fetch>;

describe("Workflow Engine Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should prevent following redirects in webhook steps (SSRF protection)", async () => {
    // Setup a workflow with a webhook step
    const workflow: Workflow = {
      id: "wf-1",
      name: "Security Test Workflow",
      steps: [
        {
          id: "step-1",
          type: "webhook",
          config: {
            url: "http://safe.com/redirect",
            method: "GET",
          },
        },
      ],
    };

    // Mock fetch response
    mockedFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    // Execute workflow
    await executeWorkflow(workflow);

    // Verify fetch was called with redirect: 'error'
    expect(global.fetch).toHaveBeenCalledWith(
      "http://safe.com/redirect",
      expect.objectContaining({
        method: "GET",
        redirect: "error", // This is what we want to enforce
      })
    );
  });
});
