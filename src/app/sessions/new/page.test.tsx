import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NewSessionPage from "./page";

const mockListSources = vi.fn();
const mockGetSource = vi.fn();

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/store", () => ({
    useAppStore: () => ({ templates: [] }),
}));

vi.mock("@/lib/jules-api", async () => {
    const actual = await vi.importActual<typeof import("@/lib/jules-api")>("@/lib/jules-api");
    return {
        ...actual,
        getJulesClient: () => ({
            listSources: mockListSources,
            getSource: mockGetSource,
            createSession: vi.fn(),
        }),
    };
});

const renderPage = () => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <NewSessionPage />
        </QueryClientProvider>
    );
};

const setupSources = () => {
    mockListSources.mockResolvedValue({
        sources: [
            {
                name: "sources/source-1",
                id: "source-1",
                githubRepo: {
                    owner: "acme",
                    repo: "jules",
                    isPrivate: true,
                    defaultBranch: { displayName: "main" },
                    branches: [{ displayName: "main" }, { displayName: "feature" }],
                },
            },
        ],
    });
    mockGetSource.mockResolvedValue({
        githubRepo: {
            owner: "acme",
            repo: "jules",
            isPrivate: true,
            defaultBranch: { displayName: "main" },
            branches: [{ displayName: "main" }, { displayName: "feature" }],
        },
    });
};

describe("NewSessionPage validation", () => {
    it("shows required field errors and blocks submit", async () => {
        setupSources();
        renderPage();

        await screen.findByText("acme/jules");
        const submitButton = screen.getByRole("button", { name: /start session/i });
        fireEvent.click(submitButton);

        expect(await screen.findByText("Prompt is required.")).toBeDefined();
        expect(screen.getByText("Repository is required.")).toBeDefined();
        expect(submitButton).toBeDisabled();

        fireEvent.click(screen.getByText("acme/jules"));
        fireEvent.click(screen.getByLabelText("Automatically create pull request"));
        fireEvent.change(
            screen.getByPlaceholderText(/describe the task in detail/i),
            { target: { value: "Add tests" } }
        );

        await waitFor(() => {
            expect(screen.queryByText("Prompt is required.")).toBeNull();
            expect(screen.queryByText("Repository is required.")).toBeNull();
        });
        expect(submitButton).not.toBeDisabled();
    });

    it("validates new branch naming and conflicts", async () => {
        setupSources();
        renderPage();

        await screen.findByText("acme/jules");
        fireEvent.click(screen.getByText("acme/jules"));
        fireEvent.change(
            screen.getByPlaceholderText(/describe the task in detail/i),
            { target: { value: "Ship feature" } }
        );

        fireEvent.click(screen.getByRole("button", { name: /new branch/i }));
        fireEvent.change(screen.getByPlaceholderText(/jules\/new-feature/i), {
            target: { value: "feature" },
        });

        fireEvent.click(screen.getByRole("button", { name: /start session/i }));
        expect(await screen.findByText("Branch name already exists. Choose a new name.")).toBeDefined();

        fireEvent.change(screen.getByPlaceholderText(/jules\/new-feature/i), {
            target: { value: "bad branch" },
        });
        expect(
            await screen.findByText(
                "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters."
            )
        ).toBeDefined();

        fireEvent.change(screen.getByPlaceholderText(/jules\/new-feature/i), {
            target: { value: "feature/new" },
        });

        await waitFor(() => {
            expect(
                screen.queryByText("Branch name already exists. Choose a new name.")
            ).toBeNull();
            expect(
                screen.queryByText(
                    "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters."
                )
            ).toBeNull();
        });
    });

    it("blocks auto-create PR on default branch", async () => {
        setupSources();
        renderPage();

        await screen.findByText("acme/jules");
        fireEvent.click(screen.getByText("acme/jules"));
        fireEvent.change(
            screen.getByPlaceholderText(/describe the task in detail/i),
            { target: { value: "Fix bug" } }
        );

        fireEvent.click(screen.getByRole("button", { name: /start session/i }));
        expect(
            await screen.findByText(
                "Auto-create PR requires working on a non-default branch."
            )
        ).toBeDefined();
    });
});
