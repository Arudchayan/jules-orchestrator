import { describe, it, expect } from "vitest";
import {
  createIntegrationSchema,
  createWebhookSchema,
  createActivitySchema,
  paginationSchema,
  validateBody,
  validateQuery,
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

  describe("createWebhookSchema", () => {
    it("validates valid webhook data", () => {
      const validData = {
        name: "My Webhook",
        workflowId: "wf-123",
      };

      const result = validateBody(createWebhookSchema, validData);
      expect(result.success).toBe(true);
    });

    it("validates webhook without workflowId", () => {
      const validData = {
        name: "My Webhook",
      };

      const result = validateBody(createWebhookSchema, validData);
      expect(result.success).toBe(true);
    });

    it("rejects empty name", () => {
      const invalidData = {
        name: "",
      };

      const result = validateBody(createWebhookSchema, invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe("createActivitySchema", () => {
    it("validates valid activity data", () => {
      const validData = {
        type: "session_created",
        action: "created",
        entityType: "session",
        entityId: "sess-123",
      };

      const result = validateBody(createActivitySchema, validData);
      expect(result.success).toBe(true);
    });

    it("validates activity with optional fields", () => {
      const validData = {
        type: "session_created",
        action: "created",
        entityType: "session",
        entityId: "sess-123",
        metadata: { foo: "bar" },
        userId: "user-1",
        sessionId: "sess-1",
      };

      const result = validateBody(createActivitySchema, validData);
      expect(result.success).toBe(true);
    });

    it("rejects missing required fields", () => {
      const invalidData = {
        type: "session_created",
        // missing action, entityType, entityId
      };

      const result = validateBody(createActivitySchema, invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe("paginationSchema", () => {
    it("applies defaults for missing values", () => {
      const result = validateBody(paginationSchema, {});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(50);
        expect(result.data.offset).toBe(0);
      }
    });

    it("coerces string values to numbers", () => {
      const result = validateBody(paginationSchema, {
        limit: "25",
        offset: "10",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(25);
        expect(result.data.offset).toBe(10);
      }
    });

    it("enforces max limit of 100", () => {
      const result = validateBody(paginationSchema, {
        limit: "150",
      });
      expect(result.success).toBe(false);
    });

    it("rejects negative offset", () => {
      const result = validateBody(paginationSchema, {
        offset: "-5",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("validateQuery", () => {
    it("parses URLSearchParams correctly", () => {
      const params = new URLSearchParams("limit=20&offset=5");
      const result = validateQuery(paginationSchema, params);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(20);
        expect(result.data.offset).toBe(5);
      }
    });
  });
});
