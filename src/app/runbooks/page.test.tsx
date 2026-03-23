import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RunbooksPage from "./page";

vi.mock("@/lib/store", () => ({
  useAppStore: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: vi.fn().mockReturnValue(null),
  }),
}));

import { useAppStore } from "@/lib/store";

const mockedUseAppStore = vi.mocked(useAppStore);

describe("RunbooksPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAppStore.mockReturnValue({
      runbooks: [],
      addRunbook: vi.fn(),
      removeRunbook: vi.fn(),
      scheduledJobs: [],
      workflows: [],
    } as never);
  });

  it("renders empty state when no runbooks exist", () => {
    render(<RunbooksPage />);

    expect(screen.getByText("Runbooks")).toBeInTheDocument();
    expect(screen.getByText("No runbooks yet")).toBeInTheDocument();
  });

  it("opens create form from header action", () => {
    render(<RunbooksPage />);
    fireEvent.click(screen.getByRole("button", { name: "New Runbook" }));

    expect(screen.getByRole("heading", { name: "Create Runbook" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Runbook name")).toBeInTheDocument();
  });
});
