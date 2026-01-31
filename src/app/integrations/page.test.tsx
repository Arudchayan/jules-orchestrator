import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi, describe, it, expect, beforeEach } from "vitest";
import IntegrationsPage from "./page";

// Helper to wrap component with QueryClientProvider
const renderWithClient = (ui: React.ReactNode) => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    );
};

describe("IntegrationsPage Accessibility", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        global.fetch = vi.fn();
    });

    it("has accessible delete buttons", async () => {
        const mockIntegrations = {
            integrations: [
                {
                    id: "1",
                    type: "github_actions",
                    name: "My GitHub",
                    config: {},
                    isActive: true,
                    lastSyncAt: "2024-01-01T00:00:00Z",
                    createdAt: "2024-01-01T00:00:00Z",
                    _count: { events: 10 },
                },
            ],
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
            ok: true,
            json: async () => mockIntegrations,
        });

        renderWithClient(<IntegrationsPage />);

        // Wait for integrations to load
        await waitFor(() => {
            expect(screen.getByText("My GitHub")).toBeInTheDocument();
        });

        // The delete button on the card currently has NO text and NO aria-label.
        // Ideally we should be able to find it by its accessible name.
        const deleteBtn = screen.queryByRole("button", { name: "Delete integration" });

        // In the current broken state, this should be null.
        // We are asserting the current state to demonstrate the issue,
        // OR we can assert the desired state and expect it to fail (TDD).
        // Let's assert the desired state.

        expect(deleteBtn).toBeInTheDocument();
    });

    it("has accessible form labels in Add Integration dialog", async () => {
        // Mock empty integrations
        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
            ok: true,
            json: async () => ({ integrations: [] }),
        });

        renderWithClient(<IntegrationsPage />);

        // Click "Add Integration"
        fireEvent.click(screen.getByText("Add Integration"));

        // Click "Vercel" to open the form
        // We need to wait for the dialog content or find the element
        await waitFor(() => {
             expect(screen.getByText("Select Integration")).toBeInTheDocument();
        });

        // "Vercel" appears multiple times (heading, description, etc).
        // We want the one in the selection list which is a button.
        const vercelOption = screen.getByRole('button', { name: /Vercel/i });
        fireEvent.click(vercelOption);

        // Now the form is open.
        await waitFor(() => {
            expect(screen.getByText("Connect Vercel")).toBeInTheDocument();
        });

        // We check if inputs have accessible names.
        // The "Name" input.
        expect(screen.getByLabelText("Name")).toBeInTheDocument();

        // And for dynamic fields:
        expect(screen.getByLabelText(/API Token/i)).toBeInTheDocument();
    });

    it("has accessible available integration cards", async () => {
        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
            ok: true,
            json: async () => ({ integrations: [] }),
        });

        renderWithClient(<IntegrationsPage />);

        // Wait for available integrations to be visible
        await waitFor(() => {
            expect(screen.getByText("Available Integrations")).toBeInTheDocument();
        });

        // Find the Vercel card. It should now be a button (role="button").
        // Since the card contains multiple text nodes, we look for one containing Vercel
        const vercelCards = screen.getAllByRole("button").filter(
            (btn) => btn.textContent?.includes("Vercel")
        );
        // There might be multiple (e.g. if one is in the list and one is a 'Connected' badge? no badge is secondary).
        // But "Available Integrations" shows cards.
        const vercelCard = vercelCards[0];

        expect(vercelCard).toBeInTheDocument();
        expect(vercelCard).toHaveAttribute("tabIndex", "0");

        // Simulate pressing Enter on the card
        fireEvent.keyDown(vercelCard!, { key: "Enter", code: "Enter" });

        // It should open the dialog
        await waitFor(() => {
            expect(screen.getByText("Connect Vercel")).toBeInTheDocument();
        });
    });
});
