import type React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";
import SessionsPage from "./page";

const listSessionsMock = vi.fn();
const deleteSessionMock = vi.fn();

vi.mock("next/link", () => ({
    default: ({
        href,
        children,
    }: {
        href: string;
        children: React.ReactNode;
    }) => <a href={href}>{children}</a>,
}));

vi.mock("@/lib/jules-api", async () => {
    const actual = await vi.importActual<typeof import("@/lib/jules-api")>(
        "@/lib/jules-api"
    );
    return {
        ...actual,
        getJulesClient: () => ({
            listSessions: listSessionsMock,
            deleteSession: deleteSessionMock,
        }),
        getSessionId: (session: { id?: string; name: string }) =>
            session.id || session.name,
    };
});

const createSession = (id: string, title: string) => ({
    id,
    name: `sessions/${id}`,
    title,
    prompt: "Test prompt",
    state: "COMPLETED" as const,
    url: "https://example.com",
    createTime: "2024-01-01T00:00:00.000Z",
    updateTime: "2024-01-01T00:00:00.000Z",
});

const renderWithClient = () => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <SessionsPage />
        </QueryClientProvider>
    );
};

describe("SessionsPage", () => {
    beforeEach(() => {
        listSessionsMock.mockReset();
        deleteSessionMock.mockReset();
    });

    it("loads additional sessions and shows end-of-list state", async () => {
        listSessionsMock
            .mockResolvedValueOnce({
                sessions: [createSession("1", "Alpha Session")],
                nextPageToken: "next-page",
            })
            .mockResolvedValueOnce({
                sessions: [createSession("2", "Beta Session")],
                nextPageToken: undefined,
            });

        renderWithClient();

        expect(await screen.findByText("Alpha Session")).toBeInTheDocument();

        const loadMoreButton = await screen.findByRole("button", {
            name: /load more/i,
        });
        fireEvent.click(loadMoreButton);

        expect(await screen.findByText("Beta Session")).toBeInTheDocument();
        expect(screen.getByText(/all sessions loaded/i)).toBeInTheDocument();

        await waitFor(() => {
            expect(listSessionsMock).toHaveBeenCalledWith(50);
            expect(listSessionsMock).toHaveBeenCalledWith(50, "next-page");
        });
    });

    it("opens delete confirmation modal and deletes session upon confirmation", async () => {
        listSessionsMock.mockResolvedValue({
            sessions: [createSession("1", "Session to Delete")],
            nextPageToken: undefined,
        });
        deleteSessionMock.mockResolvedValue({});

        renderWithClient();

        // Wait for session to load
        expect(await screen.findByText("Session to Delete")).toBeInTheDocument();

        // Find and click the delete button (trash icon)
        const deleteButtons = screen.getAllByRole("button", { name: /delete session/i });
        fireEvent.click(deleteButtons[0]);

        // Verify modal appears
        expect(await screen.findByText("Delete Session")).toBeInTheDocument();
        expect(screen.getByText(/permanently delete this session/i)).toBeInTheDocument();

        // Click Cancel
        fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

        // Verify modal disappears (using waitFor because it might animate or take a tick)
        await waitFor(() => {
            expect(screen.queryByText(/permanently delete this session/i)).not.toBeInTheDocument();
        });

        // Click delete again
        fireEvent.click(deleteButtons[0]);

        // Click Confirm Delete inside modal
        // The modal has a "Delete" button. The row also has a "Delete" button (trash icon).
        // The modal's Delete button is typically "destructive" variant.
        // We can find it by text "Delete" which is inside the button.
        // Note: The row delete button has aria-label "Delete session". The modal button has text "Delete".
        const confirmButton = screen.getByRole("button", { name: "Delete" });
        fireEvent.click(confirmButton);

        await waitFor(() => {
            expect(deleteSessionMock).toHaveBeenCalledWith("1");
        });
    });
});
