import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ErrorBoundary } from "./error-boundary";

function BuggyComponent() {
  throw new Error("Test error message");
  return null;
}

describe("ErrorBoundary", () => {
  it("renders fallback UI when error is thrown and copies to clipboard", async () => {
    // Suppress console.error in test
    vi.spyOn(console, "error").mockImplementation(() => {});

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      writable: true,
    });

    render(
      <ErrorBoundary>
        <BuggyComponent />
      </ErrorBoundary>
    );

    // Verify error is displayed
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Technical details")).toBeInTheDocument();

    // Click to copy
    const copyButton = screen.getByTitle("Copy error details");
    expect(copyButton).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(copyButton);
    });

    // Check if writeText was called with the error details
    expect(writeTextMock).toHaveBeenCalled();
    const copiedText = writeTextMock.mock.calls[0][0];
    expect(copiedText).toContain("Error: Test error message");
    expect(copiedText).toContain("Stack:");

    // Check if "Copied error details" state is activated
    expect(screen.getByRole("button", { name: "Copied error details" })).toBeInTheDocument();
  });
});
