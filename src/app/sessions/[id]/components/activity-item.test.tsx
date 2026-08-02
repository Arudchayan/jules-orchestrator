import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ActivityItem } from "./activity-item";
import type { Activity } from "@/lib/jules-api";
import { ThemeProvider } from "next-themes"; // might be needed?

// Mock some things
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("@/lib/store", () => ({
    useAppStore: vi.fn(() => "mock-theme")
}));

vi.mock("@/lib/jules-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/jules-api")>();
  return {
    ...actual,
    getJulesClient: vi.fn(() => ({
      post: vi.fn()
    })),
    getSessionId: vi.fn(() => "session-123")
  };
});

describe("ActivityItem", () => {
  it("renders a CollapsibleArtifact with proper accessibility attributes and toggles them on click", async () => {
    const mockActivity: Activity = {
      id: "act-1",
      sessionId: "session-1",
      originator: "user",
      type: "assistant_message",
      content: "Here is an artifact",
      createdAt: new Date().toISOString(),
      createTime: new Date().toISOString(),
      artifacts: [
        {
          id: "art-1",
          type: "diff",
          title: "Code Changes",
          changeSet: { diff: "+++ b/file.tsx\n- old\n+ new" }
        }
      ]
    };

    render(<ActivityItem activity={mockActivity} onActivityClick={vi.fn()} />);

    // Wait for dynamic imports to resolve
    await waitFor(() => {
        expect(screen.getByText("Changes")).toBeInTheDocument();
    });

    // Find the toggle button. It should contain the title text.
    // The button has text like "Code Changes", plus potentially the exit code.
    const toggleButton = screen.getByRole("button", { name: /Changes/i });
    expect(toggleButton).toBeInTheDocument();

    // Verify initial aria-expanded state is false
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");

    // Click it to expand
    fireEvent.click(toggleButton);

    // Verify aria-expanded is now true
    expect(toggleButton).toHaveAttribute("aria-expanded", "true");
  });
});
