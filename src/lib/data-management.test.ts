import { describe, it, expect, vi, beforeEach } from "vitest";
import { exportData, importData, validateImportData } from "./data-management";
import { useAppStore } from "./store";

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

});
