import { render, screen, act } from "@testing-library/react";
import { AutopilotDashboard } from "./autopilot-dashboard";
import { vi } from "vitest";

// Mock the store
const mockUseAutopilotStore = vi.fn();
vi.mock("@/lib/autopilot", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useAutopilotStore: (selector: any) => {
    const state = mockUseAutopilotStore();
    return selector ? selector(state) : state;
  },
}));

// Mock other dependencies
vi.mock("@/lib/jules-api", () => ({
  getJulesClient: () => ({
    listSources: vi.fn().mockResolvedValue({ sources: [] }),
  }),
}));

vi.mock("@/lib/gemini", () => ({
  GeminiClient: vi.fn().mockImplementation(() => ({
    listModels: vi.fn().mockResolvedValue([]),
  })),
}));

// Mock toast
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

describe("AutopilotDashboard", () => {
  beforeEach(() => {
    mockUseAutopilotStore.mockReturnValue({
      isActive: false,
      isThinking: false,
      goal: "",
      geminiKey: "",
      queue: [],
      history: [],
      logs: [],
      sourceId: "",
      model: "",
      selectedBranch: "",
      analysisSessionId: null,
      // Important: provide repoSummary to render the Collapsible
      repoSummary: "Some summary",
      setIsActive: vi.fn(),
      setGoal: vi.fn(),
      setGeminiKey: vi.fn(),
      setSourceId: vi.fn(),
      setModel: vi.fn(),
      setSelectedBranch: vi.fn(),
      clearQueue: vi.fn(),
      tick: vi.fn(),
    });
  });

  it("renders the context toggle button with an accessible name", async () => {
    await act(async () => {
      render(<AutopilotDashboard />);
    });

    // This expects the button to have an aria-label "Toggle context details"
    const toggleButton = screen.getByRole("button", { name: /toggle context details/i });
    expect(toggleButton).toBeInTheDocument();
  });
});
