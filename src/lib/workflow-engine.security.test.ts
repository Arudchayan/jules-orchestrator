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
const { safeFetchMock } = vi.hoisted(() => {
  return { safeFetchMock: vi.fn() };
});

vi.mock("@/lib/security", () => ({
  validateUrlSafety: vi.fn().mockResolvedValue(true),
  safeFetch: safeFetchMock,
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

  it("should use safeFetch in webhook steps (SSRF protection)", async () => {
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

    // Mock safeFetch response
    safeFetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
      text: async () => "",
    });

    // Execute workflow
    await executeWorkflow(workflow);

    // Verify safeFetch was called (which internally enforces SSRF checks)
    expect(safeFetchMock).toHaveBeenCalledWith(
      "http://safe.com/redirect",
      expect.objectContaining({
        method: "GET",
      })
    );
  });
});
