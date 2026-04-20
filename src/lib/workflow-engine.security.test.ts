import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  type MockedFunction
} from "vitest";
import { executeWorkflow, type Workflow } from "./workflow-engine";
import { safeFetch } from "@/lib/security";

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
vi.mock("@/lib/security", () => ({
  safeFetch: vi.fn(),
}));

// Mock jules-api to avoid errors if imported
vi.mock("./jules-api", () => ({
  getJulesClient: vi.fn(),
  getSessionId: vi.fn(),
  type: {}, // Mock type export if needed (usually handled by build)
}));

// Mock notifications
vi.mock("./integrations/notifications", () => ({
  notify: vi.fn(),
}));


// Mock Global Fetch (for other potential calls, though webhook uses safeFetch now)
global.fetch = vi.fn();

describe("Workflow Engine Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should use safeFetch for webhook steps (SSRF protection)", async () => {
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
    vi.mocked(safeFetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
      text: async () => "",
      headers: new Headers(),
    } as Response);

    // Execute workflow
    await executeWorkflow(workflow);

    // Verify safeFetch was called
    // We verify usage of safeFetch instead of inspecting redirect option on global.fetch,
    // as safeFetch encapsulates the anti-redirect logic.
    expect(safeFetch).toHaveBeenCalledWith(
      "http://safe.com/redirect",
      expect.objectContaining({
        method: "GET",
      })
    );
  });
});
