import { describe, it, expect, vi, beforeEach } from "vitest";
import { exportData, importData, validateImportData } from "./data-management";
import { useAppStore } from "./store";

// Mock the store module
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
        it("should return true for valid data", () => {
            const validData = {
                version: 1,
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
            expect(validateImportData(validData)).toBe(true);
        });

        it("should return false for invalid structure", () => {
            expect(validateImportData({})).toBe(false);
            expect(validateImportData(null)).toBe(false);
            expect(validateImportData({ version: 1 })).toBe(false);
            expect(validateImportData({ version: 1, data: "invalid" })).toBe(false);
             // Missing arrays in data
            expect(validateImportData({ version: 1, data: {} })).toBe(false);
        });
    });

    describe("exportData", () => {
         it("should trigger download with correct data", () => {
            const mockState = {
                workflows: [{ id: "w1" }],
                templates: [],
                skills: [],
                scheduledJobs: [],
                models: [],
                theme: "dark",
                debugMode: false,
            };
            // @ts-expect-error - mockReturnValue is not on the original type but added by vi.mock
            useAppStore.getState.mockReturnValue(mockState);

            // Mock browser APIs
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
            expect(global.URL.createObjectURL).toHaveBeenCalled();
            expect(createElementSpy).toHaveBeenCalledWith("a");
            expect(mockLink.href).toBe(mockUrl);
            expect(mockLink.download).toMatch(/jules-backup-.*\.json/);
            expect(mockLink.click).toHaveBeenCalled();

            // cleanup
            createElementSpy.mockRestore();
            appendChildSpy.mockRestore();
            removeChildSpy.mockRestore();
        });
    });

    describe("importData", () => {
        it("should update store with valid data", () => {
            const setWorkflows = vi.fn();
            const setTemplates = vi.fn();
            const setSkills = vi.fn();
            const setScheduledJobs = vi.fn();
            const setModels = vi.fn();
            const setTheme = vi.fn();
            const setDebugMode = vi.fn();

            // @ts-expect-error - mockReturnValue is not on the original type but added by vi.mock
            useAppStore.getState.mockReturnValue({
                setWorkflows,
                setTemplates,
                setSkills,
                setScheduledJobs,
                setModels,
                setTheme,
                setDebugMode,
            });

            const validJson = JSON.stringify({
                version: 1,
                data: {
                    workflows: [{ id: "w1", name: "Test Workflow" }],
                    templates: [],
                    skills: [],
                    scheduledJobs: [],
                    models: [],
                    theme: "light",
                    debugMode: true,
                },
            });

            const result = importData(validJson);

            expect(result.success).toBe(true);
            expect(setWorkflows).toHaveBeenCalledWith([{ id: "w1", name: "Test Workflow" }]);
            expect(setTheme).toHaveBeenCalledWith("light");
            expect(setDebugMode).toHaveBeenCalledWith(true);
        });

        it("should return error for invalid JSON", () => {
             const result = importData("invalid-json");
             expect(result.success).toBe(false);
             expect(result.message).toContain("Failed to parse");
        });

        it("should return error for invalid data structure", () => {
            const invalidJson = JSON.stringify({ version: 1, data: {} });
            const result = importData(invalidJson);
            expect(result.success).toBe(false);
            expect(result.message).toContain("Invalid backup file");
        });
    });
});
