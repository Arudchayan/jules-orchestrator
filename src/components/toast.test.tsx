import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { ToastProvider, useToast } from "./toast";

// Test component that exposes toast functions
function TestComponent() {
    const toast = useToast();

    return (
        <div>
            <button onClick={() => toast.success("Success!", "Operation completed")}>
                Show Success
            </button>
            <button onClick={() => toast.error("Error!", "Something went wrong")}>
                Show Error
            </button>
            <button onClick={() => toast.info("Info", "Here's some information")}>
                Show Info
            </button>
            <button onClick={() => toast.warning("Warning", "Be careful")}>
                Show Warning
            </button>
        </div>
    );
}

describe("Toast", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("throws error when useToast is used outside provider", () => {
        // Suppress console.error for this test
        const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        
        expect(() => {
            render(<TestComponent />);
        }).toThrow("useToast must be used within a ToastProvider");
        
        consoleSpy.mockRestore();
    });

    it("renders success toast", async () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Success"));

        expect(screen.getByText("Success!")).toBeDefined();
        expect(screen.getByText("Operation completed")).toBeDefined();
    });

    it("renders error toast", () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Error"));

        expect(screen.getByText("Error!")).toBeDefined();
        expect(screen.getByText("Something went wrong")).toBeDefined();
    });

    it("renders info toast", () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Info"));

        expect(screen.getByText("Info")).toBeDefined();
        expect(screen.getByText("Here's some information")).toBeDefined();
    });

    it("renders warning toast", () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Warning"));

        expect(screen.getByText("Warning")).toBeDefined();
        expect(screen.getByText("Be careful")).toBeDefined();
    });

    it("auto-dismisses toasts after duration", async () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Success"));
        expect(screen.getByText("Success!")).toBeDefined();

        // Fast-forward past the default 5 second duration
        await act(async () => {
            vi.advanceTimersByTime(5100);
        });

        // The toast should be removed after the timer
        expect(screen.queryByText("Success!")).toBeNull();
    });

    it("can dismiss toast manually", () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Success"));
        expect(screen.getByText("Success!")).toBeDefined();

        // Find and click the close button
        const closeButtons = screen.getAllByRole("button");
        const closeButton = closeButtons.find((btn) => btn.querySelector("svg"));
        if (closeButton) {
            fireEvent.click(closeButton);
        }

        expect(screen.queryByText("Success!")).toBeNull();
    });

    it("can show multiple toasts", () => {
        render(
            <ToastProvider>
                <TestComponent />
            </ToastProvider>
        );

        fireEvent.click(screen.getByText("Show Success"));
        fireEvent.click(screen.getByText("Show Error"));
        fireEvent.click(screen.getByText("Show Info"));

        expect(screen.getByText("Success!")).toBeDefined();
        expect(screen.getByText("Error!")).toBeDefined();
        expect(screen.getByText("Info")).toBeDefined();
    });
});
