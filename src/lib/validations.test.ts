import { describe, it, expect } from "vitest";
import {
  createIntegrationSchema,
  updateIntegrationSchema,
  validateBody,
} from "./validations";

describe("validations", () => {
  describe("createIntegrationSchema", () => {
    it("validates valid integration data", () => {
      const validData = {
        type: "slack",
        name: "My Slack Integration",
        config: { webhookUrl: "https://hooks.slack.com/..." },
      };

      const result = validateBody(createIntegrationSchema, validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe("slack");
        expect(result.data.name).toBe("My Slack Integration");
      }
    });

    it("rejects invalid integration type", () => {
      const invalidData = {
        type: "invalid_type",
        name: "Test",
        config: {},
      };

      const result = validateBody(createIntegrationSchema, invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("type");
      }
    });

    it("rejects missing name", () => {
      const invalidData = {
        type: "slack",
        config: {},
      };

      const result = validateBody(createIntegrationSchema, invalidData);
      expect(result.success).toBe(false);
    });

    it("rejects name that is too long", () => {
      const invalidData = {
        type: "slack",
        name: "x".repeat(101),
        config: {},
      };

      const result = validateBody(createIntegrationSchema, invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("too long");
      }
    });
  });

  describe("updateIntegrationSchema", () => {
    it("accepts partial updates", () => {
      const result = validateBody(updateIntegrationSchema, { isActive: false });
      expect(result.success).toBe(true);
    });
  });
});
