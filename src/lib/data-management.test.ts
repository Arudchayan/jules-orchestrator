import { describe, it, expect, vi, beforeEach } from "vitest";
import { exportData, importData, duplicateWorkflow } from "./data-management";
import { validateImportData } from "./data-management/validation";
import { useAppStore, type Workflow } from "./store";

vi.mock("./store", () => ({
  useAppStore: {
    getState: vi.fn(),
  },
}));

describe("Data Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("validateImportData", () => {
    it("accepts v2 backups", () => {
      const valid = {
        version: 2,
        timestamp: "2026-01-01T00:00:00.000Z",
        data: {
          workflows: [],
          theme: "dark",
          debugMode: false,
        },
      };
      expect(validateImportData(valid)).toBe(true);
    });

    it("accepts legacy v1 backups", () => {
      const legacy = {
        version: 1,
        timestamp: "2025-01-01T00:00:00.000Z",
        data: {
          workflows: [],
          templates: [],
          skills: [],
          scheduledJobs: [],
          models: [],
          theme: "dark",
          debugMode: false,
        },
      };
      expect(validateImportData(legacy)).toBe(true);
    });

    it("rejects invalid structure", () => {
      expect(validateImportData({})).toBe(false);
      expect(validateImportData(null)).toBe(false);
      expect(validateImportData({ version: 2, data: {} })).toBe(false);
    });
  });

  describe("exportData", () => {
    it("triggers download with v2 payload", () => {
      const mockState = {
        workflows: [{ id: "w1", name: "W", steps: [] }],
        theme: "dark",
        debugMode: false,
      };
      vi.mocked(useAppStore.getState).mockReturnValue(mockState as ReturnType<typeof useAppStore.getState>);

      const mockUrl = "blob:test-url";
      global.URL.createObjectURL = vi.fn().mockReturnValue(mockUrl);
      global.URL.revokeObjectURL = vi.fn();

      const mockLink = {
        href: "",
        download: "",
        click: vi.fn(),
      } as unknown as HTMLAnchorElement;

      const createElementSpy = vi.spyOn(document, "createElement").mockReturnValue(mockLink);
      const appendChildSpy = vi.spyOn(document.body, "appendChild").mockImplementation(() => mockLink);
      const removeChildSpy = vi.spyOn(document.body, "removeChild").mockImplementation(() => mockLink);

      exportData();

      expect(useAppStore.getState).toHaveBeenCalled();
      expect(mockLink.click).toHaveBeenCalled();

      createElementSpy.mockRestore();
      appendChildSpy.mockRestore();
      removeChildSpy.mockRestore();
    });
  });

  describe("importData", () => {
    it("restores workflows and UI prefs", () => {
      const setWorkflows = vi.fn();
      const setTheme = vi.fn();
      const setDebugMode = vi.fn();

      vi.mocked(useAppStore.getState).mockReturnValue({
        setWorkflows,
        setTheme,
        setDebugMode,
      } as unknown as ReturnType<typeof useAppStore.getState>);

      const json = JSON.stringify({
        version: 2,
        timestamp: "2026-01-01T00:00:00.000Z",
        data: {
          workflows: [{ id: "w1", name: "Test", steps: [] }],
          theme: "light",
          debugMode: true,
        },
      });

      const result = importData(json);
      expect(result.success).toBe(true);
      expect(setWorkflows).toHaveBeenCalledWith([{ id: "w1", name: "Test", steps: [] }]);
      expect(setTheme).toHaveBeenCalledWith("light");
      expect(setDebugMode).toHaveBeenCalledWith(true);
    });
  });

  describe("duplicateWorkflow", () => {
    it("duplicates a workflow with new IDs for workflow and steps", () => {
      const addWorkflow = vi.fn();

      vi.mocked(useAppStore.getState).mockReturnValue({
        addWorkflow,
      } as unknown as ReturnType<typeof useAppStore.getState>);

      const workflow: Workflow = {
        id: "w1",
        name: "Test Workflow",
        steps: [
          {
            id: "s1",
            type: "session",
            config: {},
            nextStepId: "s2",
          },
          {
            id: "s2",
            type: "condition",
            config: {},
            conditionTrueStepId: "s3",
            conditionFalseStepId: "s4",
          },
          {
            id: "s3",
            type: "delay",
            config: {},
          },
          {
            id: "s4",
            type: "notification",
            config: {},
          },
        ],
        layoutJson: JSON.stringify({
          nodes: [
            { id: "start" },
            { id: "s1", data: { step: { id: "s1" } } },
            { id: "s2", data: { step: { id: "s2" } } },
            { id: "s3", data: { step: { id: "s3" } } },
            { id: "s4", data: { step: { id: "s4" } } },
          ],
          edges: [
            { id: "e1", source: "start", target: "s1" },
            { id: "e2", source: "s1", target: "s2" },
            { id: "e3", source: "s2", target: "s3" },
            { id: "e4", source: "s2", target: "s4" },
          ],
        }),
      };

      const result = duplicateWorkflow(workflow);
      expect(result.success).toBe(true);
      expect(result.workflowId).toBeDefined();
      expect(result.workflowId).not.toBe(workflow.id);

      expect(addWorkflow).toHaveBeenCalled();

      const duplicatedWorkflow = addWorkflow.mock.calls[0][0];

      expect(duplicatedWorkflow.id).toBe(result.workflowId);
      expect(duplicatedWorkflow.name).toBe("Test Workflow (Copy)");
      expect(duplicatedWorkflow.steps).toHaveLength(4);

      expect(duplicatedWorkflow.steps[0].id).not.toBe("s1");
      expect(duplicatedWorkflow.steps[1].id).not.toBe("s2");
      expect(duplicatedWorkflow.steps[2].id).not.toBe("s3");
      expect(duplicatedWorkflow.steps[3].id).not.toBe("s4");

      expect(duplicatedWorkflow.steps[0].nextStepId).toBe(duplicatedWorkflow.steps[1].id);
      expect(duplicatedWorkflow.steps[1].conditionTrueStepId).toBe(duplicatedWorkflow.steps[2].id);
      expect(duplicatedWorkflow.steps[1].conditionFalseStepId).toBe(duplicatedWorkflow.steps[3].id);

      const duplicatedLayout = JSON.parse(duplicatedWorkflow.layoutJson);

      expect(duplicatedLayout.nodes).toHaveLength(5);
      expect(duplicatedLayout.nodes[0].id).toBe("start");
      expect(duplicatedLayout.nodes[1].id).toBe(duplicatedWorkflow.steps[0].id);
      expect(duplicatedLayout.nodes[1].data.step.id).toBe(duplicatedWorkflow.steps[0].id);

      expect(duplicatedLayout.edges).toHaveLength(4);
      expect(duplicatedLayout.edges[0].id).not.toBe("e1");
      expect(duplicatedLayout.edges[0].source).toBe("start");
      expect(duplicatedLayout.edges[0].target).toBe(duplicatedWorkflow.steps[0].id);

      expect(duplicatedLayout.edges[1].source).toBe(duplicatedWorkflow.steps[0].id);
      expect(duplicatedLayout.edges[1].target).toBe(duplicatedWorkflow.steps[1].id);
    });
  });

});
