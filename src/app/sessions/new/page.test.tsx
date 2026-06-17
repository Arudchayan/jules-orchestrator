import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import NewSessionPage from "./page";

const useQuery = vi.fn();
const useInfiniteQuery = vi.fn();
const useMutation = vi.fn();
const useQueryClient = vi.fn();

vi.mock("@tanstack/react-query", () => ({
    useQuery: (...args: unknown[]) => useQuery(...args),
    useInfiniteQuery: (...args: unknown[]) => useInfiniteQuery(...args),
    useMutation: (...args: unknown[]) => useMutation(...args),
    useQueryClient: () => useQueryClient(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/jules-api", () => ({
    getJulesClient: () => null,
    getSessionId: vi.fn(),
    getSourceId: (source: { name: string }) => source.name,
}));

vi.mock("@/lib/store", () => {
    const state = {
        templates: [],
        rateLimitRemaining: null as number | null,
        rateLimitReset: null as number | null,
        setRateLimit: vi.fn(),
    };
    return {
        useAppStore: <T,>(selector?: (s: typeof state) => T) =>
            selector ? selector(state) : state,
    };
});

describe("NewSessionPage character counters", () => {
    beforeEach(() => {
        useQuery.mockReset();
        useInfiniteQuery.mockReset();
        useMutation.mockReset();
        useQueryClient.mockReset();

        useQuery.mockImplementation(({ queryKey }: { queryKey?: unknown[] }) => {
            if (queryKey?.[0] === "source") {
                return { data: null, isLoading: false };
            }
            return { data: null, isLoading: false };
        });

        useInfiniteQuery.mockImplementation(() => ({
            data: { pages: [{ sources: [] }] },
            isLoading: false,
            isFetching: false,
            isFetchingNextPage: false,
            hasNextPage: false,
            fetchNextPage: vi.fn(),
        }));

        useMutation.mockReturnValue({ mutate: vi.fn(), isPending: false });
        useQueryClient.mockReturnValue({ invalidateQueries: vi.fn() });
    });

    it("shows character counts and updates for title and prompt", () => {
        render(<NewSessionPage />);

        const titleInput = screen.getByPlaceholderText(
            "e.g., Add unit tests for auth module",
        );
        const promptInput = screen.getByPlaceholderText(
            "Describe the task in detail. Be specific about what you want Jules to accomplish...",
        );

        expect(screen.getAllByText("0 characters")).toHaveLength(3);
        expect(titleInput).toHaveAttribute("aria-describedby", "session-title-count");
        expect(promptInput).toHaveAttribute("aria-describedby", "session-prompt-count");

        fireEvent.change(titleInput, { target: { value: "Auth tests" } });
        fireEvent.change(promptInput, { target: { value: "Add tests." } });

        expect(screen.getAllByText("10 characters")).toHaveLength(2);
    });

    it("shows and updates the repository filter character count", () => {
        render(<NewSessionPage />);

        const filterInput = screen.getByPlaceholderText("Search repositories...");
        expect(filterInput).toHaveAttribute(
            "aria-describedby",
            "session-source-filter-count",
        );

        expect(screen.getAllByText("0 characters").length).toBeGreaterThan(0);

        fireEvent.change(filterInput, { target: { value: "core" } });
        expect(screen.getByText("4 characters")).toBeInTheDocument();
    });

    it("selects a repository without showing unrelated prompt validation", () => {
        useInfiniteQuery.mockImplementation(() => ({
            data: {
                pages: [{
                    sources: [{
                        name: "sources/github/acme/app",
                        githubRepo: {
                            owner: "acme",
                            repo: "app",
                            defaultBranch: { displayName: "main" },
                            branches: [{ displayName: "main" }],
                        },
                    }],
                }],
            },
            isLoading: false,
            isFetching: false,
            isFetchingNextPage: false,
            hasNextPage: false,
            fetchNextPage: vi.fn(),
        }));

        render(<NewSessionPage />);

        fireEvent.click(screen.getByRole("button", { name: /app/i }));

        expect(screen.getByText("selected")).toBeInTheDocument();
        expect(screen.queryByText("Prompt is required.")).not.toBeInTheDocument();
    });

    it("keeps Start Session clickable so submit can reveal validation", () => {
        render(<NewSessionPage />);

        const startButton = screen.getByRole("button", { name: /start session/i });
        expect(startButton).not.toBeDisabled();

        fireEvent.click(startButton);

        expect(screen.getByText("Title is required.")).toBeInTheDocument();
        expect(screen.getByText("Prompt is required.")).toBeInTheDocument();
    });
});
