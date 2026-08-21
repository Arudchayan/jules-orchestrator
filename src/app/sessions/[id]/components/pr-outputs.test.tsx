import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { PullRequestOutputs } from "./pr-outputs";
import type { SessionOutput } from "@/modules/jules-bridge";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("PullRequestOutputs", () => {
  const outputs: SessionOutput[] = [
    {
      pullRequest: {
        url: "https://github.com/example/repo/pull/42",
        title: "Add PR metadata rendering",
        description: "Adds metadata grid and copy action.",
        author: "Ada Lovelace",
        status: "open",
        createdAt: "2024-04-01T10:00:00Z",
        updatedAt: "2024-04-02T12:00:00Z",
      },
    },
  ];

  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders metadata fields for each pull request output", () => {
    render(<PullRequestOutputs outputs={outputs} />);

    expect(screen.getByText("PR Outputs")).toBeDefined();
    expect(screen.getByText("Author")).toBeDefined();
    expect(screen.getByText("Ada Lovelace")).toBeDefined();
    expect(screen.getByText("Created")).toBeDefined();
    expect(screen.getByText("Updated")).toBeDefined();
    expect(screen.getByText("URL")).toBeDefined();
    expect(screen.getByRole("link", { name: outputs[0].pullRequest?.url ?? "" })).toBeDefined();
  });

  it("copies the pull request URL and shows feedback", async () => {
    render(<PullRequestOutputs outputs={outputs} />);

    const button = screen.getByRole("button", { name: /copy pull request url/i });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "https://github.com/example/repo/pull/42"
    );
    expect(button).toHaveTextContent("Copied");
  });
});
