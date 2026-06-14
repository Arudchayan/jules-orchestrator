import { describe, it, expect } from "vitest";
import { sanitizeConfig } from "./security";

describe("sanitizeConfig - recursive", () => {
  it("should recursively mask values in nested objects", () => {
    const config = {
      nested: {
        apiKey: "secret-123",
        public: "visible",
        deeply: {
            password: "hidden",
        }
      },
      public: "visible-top"
    };

    type Config = typeof config;
    const sanitized = sanitizeConfig(config) as Config;

    expect(sanitized.nested.apiKey).toBe("••••••••");
    expect(sanitized.nested.public).toBe("visible");
    expect(sanitized.nested.deeply.password).toBe("••••••••");
    expect(sanitized.public).toBe("visible-top");
  });
});
