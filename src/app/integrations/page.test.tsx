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
        const deleteBtn = screen.queryByRole("button", { name: "Delete My GitHub integration" });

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

        // Click "GitHub Actions" to open the form
        // We need to wait for the dialog content or find the element
        await waitFor(() => {
             expect(screen.getByText("Select Integration")).toBeInTheDocument();
        });

        // "GitHub Actions" appears multiple times (heading, description, etc).
        // We want the one in the selection list which is a button.
        const githubActionsOption = screen.getByRole('button', { name: /GitHub Actions/i });
        fireEvent.click(githubActionsOption);

        // Now the form is open.
        await waitFor(() => {
            expect(screen.getByText("Connect GitHub Actions")).toBeInTheDocument();
        });

        // We check if inputs have accessible names.
        // The "Name" input.
        expect(screen.getByLabelText("Name")).toBeInTheDocument();

        // And for dynamic fields:
        expect(screen.getByLabelText(/Personal Access Token/i)).toBeInTheDocument();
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

        const githubActionsCard = screen.getByRole("button", { name: /GitHub Actions/i });
        expect(githubActionsCard).toBeInTheDocument();

        fireEvent.click(githubActionsCard);

        // It should open the dialog
        await waitFor(() => {
            expect(screen.getByText("Connect GitHub Actions")).toBeInTheDocument();
        });
    });

    it("shows alert and retry when integrations list request fails", async () => {
        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
            ok: false,
            status: 500,
            json: async () => ({ error: "Failed to fetch integrations" }),
        });

        renderWithClient(<IntegrationsPage />);

        await waitFor(() => {
            expect(screen.getByRole("alert")).toBeInTheDocument();
        });
        expect(screen.getByText("Failed to load integrations")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    });
});
