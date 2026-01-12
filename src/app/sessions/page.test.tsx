import type React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";
import SessionsPage from "./page";

const listSessionsMock = vi.fn();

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
            deleteSession: vi.fn(),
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

describe("SessionsPage pagination", () => {
    beforeEach(() => {
        listSessionsMock.mockReset();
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
});
