import type React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessionsPage from "./page";

const listSessionsMock = vi.fn();
const deleteSessionMock = vi.fn();
const sendMessageMock = vi.fn();
const toastMock = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
}));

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
    toast: toastMock,
}));

vi.mock("@/hooks/use-mobile", () => ({
    useIsMobile: () => false,
}));

vi.mock("@/hooks/use-jules-api-key", () => ({
    useJulesApiKeyConfigured: () => true,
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
            sendMessage: sendMessageMock,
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

// Mock @tanstack/react-virtual to render all items in tests (jsdom has no scroll height)
vi.mock("@tanstack/react-virtual", () => ({
    useVirtualizer: (opts: { count: number }) => ({
        getVirtualItems: () =>
            Array.from({ length: opts.count }, (_, i) => ({
                index: i,
                key: i,
                start: i * 73,
                size: 73,
            })),
        getTotalSize: () => opts.count * 73,
    }),
}));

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

const createSessionWithState = (
    id: string,
    title: string,
    state:
        | "COMPLETED"
        | "AWAITING_USER_FEEDBACK"
        | "AWAITING_PLAN_APPROVAL"
        | "FAILED"
) => ({
    ...createSession(id, title),
    state,
});

const createDeferred = <T,>() => {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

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

describe("SessionsPage loading gate", () => {
    beforeEach(() => {
        listSessionsMock.mockReset();
        deleteSessionMock.mockReset();
        sendMessageMock.mockReset();
        Object.values(toastMock).forEach((mockFn) => mockFn.mockReset());
        localStorage.setItem("onboarding.sessions.v1", "completed");
    });

    it("shows catalog skeleton while loading and does not show API key empty state", async () => {
        listSessionsMock.mockReturnValue(new Promise(() => {}));

        renderWithClient();

        expect(await screen.findByLabelText(/loading sessions/i)).toBeInTheDocument();
        expect(screen.queryByText(/api key required/i)).not.toBeInTheDocument();
    });
});

describe("SessionsPage pagination", () => {
    beforeEach(() => {
        listSessionsMock.mockReset();
        deleteSessionMock.mockReset();
        sendMessageMock.mockReset();
        Object.values(toastMock).forEach((mockFn) => mockFn.mockReset());
        localStorage.setItem("onboarding.sessions.v1", "completed");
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
            expect(listSessionsMock).toHaveBeenCalledWith(100, undefined);
            expect(listSessionsMock).toHaveBeenCalledWith(50, "next-token");
        });
    });

    it("shows a loading state while fetching the next page", async () => {
        const deferred = createDeferred<{ sessions: ReturnType<typeof createSession>[]; nextPageToken?: string }>();
        listSessionsMock
            .mockResolvedValueOnce({
                sessions: [createSession("1", "First Session")],
                nextPageToken: "next-token",
            })
            .mockReturnValueOnce(deferred.promise);

        renderWithClient();

        expect(await screen.findByText("First Session")).toBeInTheDocument();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /load more/i,
            })
        );

        expect(await screen.findByRole("button", { name: /loading more sessions/i })).toBeDisabled();
        expect(screen.getByText(/fetching the next page/i)).toBeInTheDocument();

        deferred.resolve({
            sessions: [createSession("2", "Second Session")],
            nextPageToken: undefined,
        });

        expect(await screen.findByText("Second Session")).toBeInTheDocument();
    });

    it("disables the bulk action when no sessions are awaiting user feedback", async () => {
        listSessionsMock.mockResolvedValue({
            sessions: [createSession("1", "Completed Session")],
        });

        renderWithClient();

        expect(await screen.findByText("Completed Session")).toBeInTheDocument();
        expect(screen.getByText(/no sessions awaiting feedback/i)).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /message waiting for feedback/i }),
        ).not.toBeInTheDocument();
    });

    it("sends the custom message only to sessions awaiting user feedback", async () => {
        listSessionsMock.mockResolvedValue({
            sessions: [
                createSessionWithState("1", "Needs Feedback A", "AWAITING_USER_FEEDBACK"),
                createSessionWithState("2", "Needs Plan Approval", "AWAITING_PLAN_APPROVAL"),
                createSessionWithState("3", "Completed Session", "COMPLETED"),
                createSessionWithState("4", "Needs Feedback B", "AWAITING_USER_FEEDBACK"),
            ],
        });
        sendMessageMock.mockResolvedValue(undefined);

        renderWithClient();

        expect(await screen.findByText("Needs Feedback A")).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: /message waiting for feedback/i })
        );

        fireEvent.change(screen.getByLabelText("Message"), {
            target: { value: "Please review and reply." },
        });

        fireEvent.click(screen.getByRole("button", { name: /send message/i }));

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledTimes(2);
        });

        expect(sendMessageMock).toHaveBeenNthCalledWith(
            1,
            "sessions/1",
            "Please review and reply."
        );
        expect(sendMessageMock).toHaveBeenNthCalledWith(
            2,
            "sessions/4",
            "Please review and reply."
        );
        expect(sendMessageMock).not.toHaveBeenCalledWith(
            "sessions/2",
            "Please review and reply."
        );
        expect(sendMessageMock).not.toHaveBeenCalledWith(
            "sessions/3",
            "Please review and reply."
        );

        await waitFor(() => {
            expect(toastMock.success).toHaveBeenCalledWith(
                "Messages sent",
                { description: "Sent your message to 2 waiting sessions." }
            );
        });
    });

    it("disables submit when the message is empty after trimming", async () => {
        listSessionsMock.mockResolvedValue({
            sessions: [
                createSessionWithState("1", "Needs Feedback Session", "AWAITING_USER_FEEDBACK"),
            ],
        });

        renderWithClient();

        expect(await screen.findByText("Needs Feedback Session")).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: /message waiting for feedback/i })
        );

        const submitButton = screen.getByRole("button", { name: /send message/i });
        expect(submitButton).toBeDisabled();

        fireEvent.change(screen.getByLabelText("Message"), {
            target: { value: "   " },
        });

        expect(submitButton).toBeDisabled();
    });

    it("shows warning feedback when some waiting-session messages fail", async () => {
        listSessionsMock.mockResolvedValue({
            sessions: [
                createSessionWithState("1", "Needs Feedback A", "AWAITING_USER_FEEDBACK"),
                createSessionWithState("2", "Needs Feedback B", "AWAITING_USER_FEEDBACK"),
                createSessionWithState("3", "Completed Session", "COMPLETED"),
            ],
        });
        sendMessageMock.mockImplementation((sessionId: string) => {
            if (sessionId === "sessions/1") {
                return Promise.resolve();
            }

            return Promise.reject(new Error("send failed"));
        });

        renderWithClient();

        expect(await screen.findByText("Needs Feedback A")).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: /message waiting for feedback/i })
        );

        fireEvent.change(screen.getByLabelText("Message"), {
            target: { value: "Please continue." },
        });

        fireEvent.click(screen.getByRole("button", { name: /send message/i }));

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledTimes(2);
        });

        await waitFor(() => {
            expect(toastMock.warning).toHaveBeenCalledWith(
                "Some messages failed",
                { description: "Sent 1; 1 failed." }
            );
        });
    });
});
