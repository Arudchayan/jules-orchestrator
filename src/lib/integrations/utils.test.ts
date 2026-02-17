import { describe, expect, it } from "vitest";

import {
  buildAutoFixPrompt,
  calculateBackoff,
  formatDuration,
  generateWebhookSecret,
  parseErrorLogs,
  truncate,
} from "./utils";

describe("integration utils", () => {
  it("parses common error log fields", () => {
    const logs = `TypeError: Boom\n    at fn (/app/file.ts:42:12)\n    at main (/app/main.ts:9:1)`;
    const parsed = parseErrorLogs(logs);

    expect(parsed.errorType).toBe("TypeError");
    expect(parsed.errorMessage).toBe("Boom");
    expect(parsed.file).toBe("/app/file.ts");
    expect(parsed.line).toBe(42);
    expect(parsed.stackTrace).toContain("at fn");
  });

  it("truncates strings safely", () => {
    expect(truncate("hello", 10)).toBe("hello");
    expect(truncate("abcdefghijkl", 8)).toBe("abcde...");
  });

  it("formats durations for seconds, minutes and hours", () => {
    expect(formatDuration(30)).toBe("30s");
    expect(formatDuration(75)).toBe("1m 15s");
    expect(formatDuration(3665)).toBe("1h 1m");
  });

  it("calculates deterministic backoff without jitter", () => {
    expect(calculateBackoff(1, 1000, 300000, false)).toBe(1000);
    expect(calculateBackoff(3, 1000, 300000, false)).toBe(4000);
    expect(calculateBackoff(20, 1000, 5000, false)).toBe(5000);
  });

  it("builds a prompt with relevant context", () => {
    const prompt = buildAutoFixPrompt({
      errorType: "TypeError",
      errorMessage: "Cannot read properties of undefined",
      file: "src/example.ts",
      testOutput: "failing test output",
    });

    expect(prompt).toContain("Fix the following TypeError");
    expect(prompt).toContain("src/example.ts");
    expect(prompt).toContain("failing test output");
  });

  it("generates a 64-char webhook secret", () => {
    const secret = generateWebhookSecret();
    expect(secret).toHaveLength(64);
    expect(secret).toMatch(/^[a-f0-9]+$/);
  });
});
