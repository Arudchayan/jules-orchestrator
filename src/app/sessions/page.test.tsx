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

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
    },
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
        hasApiKey: () => true,
        getSessionId: (session: { id?: string; name: string }) =>
            session.id || session.name,
    };
});

// Mock ResizeObserver for any responsive components
class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserver;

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

    it("loads more sessions and appends results", async () => {
        listSessionsMock
            .mockResolvedValueOnce({
                sessions: [createSession("1", "First Session")],
                nextPageToken: "next-token",
            })
            .mockResolvedValueOnce({
                sessions: [createSession("2", "Second Session")],
                nextPageToken: undefined,
            });

        renderWithClient();

        expect(await screen.findByText("First Session")).toBeInTheDocument();

        const loadMoreButton = await screen.findByRole("button", {
            name: /load more/i,
        });
        fireEvent.click(loadMoreButton);

        expect(await screen.findByText("Second Session")).toBeInTheDocument();

        await waitFor(() => {
            expect(listSessionsMock).toHaveBeenCalledWith(50);
            expect(listSessionsMock).toHaveBeenCalledWith(50, "next-token");
        });
    });
});
