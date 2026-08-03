import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAppStore, type Workflow, type Template } from "./store";

// Mock the jules-api module
vi.mock("./jules-api", () => ({
    getJulesClient: vi.fn(),
    getSessionId: vi.fn((session) => session.id || "mock-session-id"),
}));

describe("useAppStore", () => {
    beforeEach(() => {
        // Reset store to initial state before each test
        useAppStore.setState({
            theme: "dark",
            sessions: [],
            sources: [],
            workflows: [],
            templates: [],
        });
    });

    describe("theme", () => {
        it("should have dark as default theme", () => {
            expect(useAppStore.getState().theme).toBe("dark");
        });

        it("should update theme", () => {
            useAppStore.getState().setTheme("light");
            expect(useAppStore.getState().theme).toBe("light");

            useAppStore.getState().setTheme("system");
            expect(useAppStore.getState().theme).toBe("system");
        });
    });

    describe("workflows", () => {
        const createWorkflow = (id: string): Workflow => ({
            id,
            name: `Workflow ${id}`,
            steps: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });

        it("should add a workflow", () => {
            const workflow = createWorkflow("1");
            useAppStore.getState().addWorkflow(workflow);

            expect(useAppStore.getState().workflows).toHaveLength(1);
            expect(useAppStore.getState().workflows[0].id).toBe("1");
        });

        it("should update a workflow", () => {
            const workflow = createWorkflow("1");
            useAppStore.getState().addWorkflow(workflow);

            useAppStore.getState().updateWorkflow("1", { name: "Updated Name" });

            expect(useAppStore.getState().workflows[0].name).toBe("Updated Name");
        });

        it("should remove a workflow", () => {
            useAppStore.getState().addWorkflow(createWorkflow("1"));
            useAppStore.getState().addWorkflow(createWorkflow("2"));

            useAppStore.getState().removeWorkflow("1");

            expect(useAppStore.getState().workflows).toHaveLength(1);
            expect(useAppStore.getState().workflows[0].id).toBe("2");
        });
    });

    describe("templates", () => {
        const createTemplate = (id: string): Template => ({
            id,
            name: `Template ${id}`,
            prompt: `Prompt for ${id}`,
        });

        it("should add a template", () => {
            const template = createTemplate("1");
            useAppStore.getState().addTemplate(template);

            expect(useAppStore.getState().templates).toHaveLength(1);
            expect(useAppStore.getState().templates[0].id).toBe("1");
        });

        it("should update a template", () => {
            useAppStore.getState().addTemplate(createTemplate("1"));

            useAppStore.getState().updateTemplate("1", { name: "Updated Name" });

            expect(useAppStore.getState().templates[0].name).toBe("Updated Name");
        });

        it("should remove a template", () => {
            useAppStore.getState().addTemplate(createTemplate("1"));
            useAppStore.getState().addTemplate(createTemplate("2"));

            useAppStore.getState().removeTemplate("1");

            expect(useAppStore.getState().templates).toHaveLength(1);
            expect(useAppStore.getState().templates[0].id).toBe("2");
        });

        it("should set all templates", () => {
            const templates = [createTemplate("1"), createTemplate("2"), createTemplate("3")];
            useAppStore.getState().setTemplates(templates);

            expect(useAppStore.getState().templates).toHaveLength(3);
        });
    });

    describe("sessions", () => {
        const createSession = (id: string) => ({
            name: `sessions/${id}`,
            id,
            prompt: "Test prompt",
            state: "QUEUED" as const,
            url: `https://jules.google.com/sessions/${id}`,
            createTime: new Date().toISOString(),
            updateTime: new Date().toISOString(),
        });

        it("should set sessions", () => {
            const sessions = [createSession("1"), createSession("2")];
            useAppStore.getState().setSessions(sessions);

            expect(useAppStore.getState().sessions).toHaveLength(2);
        });

        it("should add a session to the beginning", () => {
            useAppStore.getState().setSessions([createSession("1")]);
            useAppStore.getState().addSession(createSession("2"));

            expect(useAppStore.getState().sessions).toHaveLength(2);
            expect(useAppStore.getState().sessions[0].id).toBe("2");
        });

        it("should update a session", () => {
            useAppStore.getState().setSessions([createSession("1")]);

            useAppStore.getState().updateSession("1", { state: "COMPLETED" });

            expect(useAppStore.getState().sessions[0].state).toBe("COMPLETED");
        });

        it("should remove a session", () => {
            useAppStore.getState().setSessions([createSession("1"), createSession("2")]);

            useAppStore.getState().removeSession("1");

            expect(useAppStore.getState().sessions).toHaveLength(1);
            expect(useAppStore.getState().sessions[0].id).toBe("2");
        });
    });

    describe("sources", () => {
        const createSource = (id: string) => ({
            name: `sources/${id}`,
            id,
            githubRepo: {
                owner: "test",
                repo: `repo-${id}`,
                isPrivate: false,
            },
        });

        it("should set sources", () => {
            const sources = [createSource("1"), createSource("2")];
            useAppStore.getState().setSources(sources);

            expect(useAppStore.getState().sources).toHaveLength(2);
        });
    });
});
