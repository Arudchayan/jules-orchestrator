import { render } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { EnvInit } from "./env-init";
import { setApiKey, hasApiKey } from "@/modules/jules-bridge";

vi.mock("@/modules/jules-bridge", () => ({
  setApiKey: vi.fn(),
  hasApiKey: vi.fn(),
}));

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
});
