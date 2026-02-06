import { describe, it, expect } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { SidebarProvider, SidebarTrigger } from "./ui/sidebar";
import React from "react";

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("SidebarTrigger", () => {
  it("shows tooltip with keyboard shortcut on hover", async () => {
    render(
      <SidebarProvider>
        <SidebarTrigger />
      </SidebarProvider>
    );

    const button = screen.getByRole("button", { name: /toggle sidebar/i });
    expect(button).toBeDefined();

    // Hover to trigger tooltip
    fireEvent.mouseOver(button);
    fireEvent.focus(button); // Tooltip might trigger on focus too

    // Wait for tooltip to appear (it should have text "Toggle Sidebar (⌘B)")
    // Note: The tooltip content is rendered in a portal, often at the root.
    // We search for the text in the document.

    // This expectation is designed to FAIL initially
    await waitFor(() => {
        // We use getAllByText because Radix might render a hidden accessible copy
        const elements = screen.getAllByText("Toggle Sidebar (⌘B)");
        expect(elements.length).toBeGreaterThan(0);
        expect(elements[0]).toBeInTheDocument();
    });
  });
});
