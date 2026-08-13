import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore, type Workflow } from "./store";

describe("useAppStore", () => {
    beforeEach(() => {
        // Reset store to initial state before each test
        useAppStore.setState({
            theme: "dark",
            sources: [],
            workflows: [],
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
