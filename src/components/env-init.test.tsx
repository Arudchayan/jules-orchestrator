import { render } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { EnvInit } from "./env-init";
import { setApiKey, hasApiKey } from "@/lib/jules-api";
import { useAutopilotStore } from "@/lib/autopilot";

vi.mock("@/lib/jules-api", () => ({
  setApiKey: vi.fn(),
  hasApiKey: vi.fn(),
}));

vi.mock("@/lib/autopilot", () => {
  const mockSetGeminiKey = vi.fn();
  const mockGetState = vi.fn().mockReturnValue({ geminiKey: "", setGeminiKey: mockSetGeminiKey });
  return {
    useAutopilotStore: {
      getState: mockGetState,
    },
  };
});

describe("EnvInit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sets Jules API key if provided and not already set", () => {
    vi.mocked(hasApiKey).mockReturnValue(false);
    render(<EnvInit julesApi="test-jules-api" />);
    expect(setApiKey).toHaveBeenCalledWith("test-jules-api");
  });

  it("does not set Jules API key if already set", () => {
    vi.mocked(hasApiKey).mockReturnValue(true);
    render(<EnvInit julesApi="test-jules-api" />);
    expect(setApiKey).not.toHaveBeenCalled();
  });

  it("sets Gemini API key if provided and not already set", () => {
    const mockSetGeminiKey = vi.fn();
    vi.mocked(useAutopilotStore.getState).mockReturnValue({ geminiKey: "", setGeminiKey: mockSetGeminiKey } as unknown as ReturnType<typeof useAutopilotStore.getState>);
    render(<EnvInit geminiApi="test-gemini-api" />);
    expect(mockSetGeminiKey).toHaveBeenCalledWith("test-gemini-api");
  });

  it("does not set Gemini API key if already set", () => {
    const mockSetGeminiKey = vi.fn();
    vi.mocked(useAutopilotStore.getState).mockReturnValue({ geminiKey: "existing-key", setGeminiKey: mockSetGeminiKey } as unknown as ReturnType<typeof useAutopilotStore.getState>);
    render(<EnvInit geminiApi="test-gemini-api" />);
    expect(mockSetGeminiKey).not.toHaveBeenCalled();
  });
});
