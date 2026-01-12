import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NewSessionPage from "./page";

const listSourcesMock = vi.fn();

vi.mock("@/lib/jules-api", () => ({
    getJulesClient: () => ({
        listSources: (...args: Parameters<typeof listSourcesMock>) => listSourcesMock(...args),
    }),
    getSessionId: (session: { id?: string; name?: string }) => session.id ?? session.name ?? "",
    getSourceId: (source: { id?: string; name: string }) => source.id ?? source.name,
}));

vi.mock("@/lib/store", () => ({
    useAppStore: () => ({ templates: [] }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

function renderPage() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <NewSessionPage />
        </QueryClientProvider>
    );
}

describe("NewSessionPage sources", () => {
    beforeEach(() => {
        listSourcesMock.mockReset();
    });

    it("filters sources with the search input", async () => {
        listSourcesMock.mockResolvedValue({ sources: [], nextPageToken: undefined });

        renderPage();

        const searchInput = screen.getByLabelText(/search repositories/i);
        fireEvent.change(searchInput, { target: { value: "api" } });

        await waitFor(() => {
            expect(listSourcesMock).toHaveBeenLastCalledWith(20, "api", undefined);
        });
    });

    it("loads additional sources when pagination is requested", async () => {
        listSourcesMock.mockImplementation((_pageSize, _filter, pageToken) => {
            if (pageToken === "next") {
                return Promise.resolve({
                    sources: [
                        {
                            name: "sources/2",
                            githubRepo: { owner: "beta", repo: "two", defaultBranch: { displayName: "main" } },
                        },
                    ],
                    nextPageToken: undefined,
                });
            }

            return Promise.resolve({
                sources: [
                    {
                        name: "sources/1",
                        githubRepo: { owner: "alpha", repo: "one", defaultBranch: { displayName: "main" } },
                    },
                ],
                nextPageToken: "next",
            });
        });

        renderPage();

        expect(await screen.findByText("alpha/one")).toBeDefined();

        const loadMore = await screen.findByRole("button", { name: /load more repositories/i });
        fireEvent.click(loadMore);

        expect(await screen.findByText("beta/two")).toBeDefined();
    });
});
