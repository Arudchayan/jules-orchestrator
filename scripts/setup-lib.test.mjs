import { describe, expect, it } from "vitest";
import { createEnvContent, generateEncryptionKey, mergeEnv } from "./setup-lib.mjs";

describe("generateEncryptionKey", () => {
  it("returns base64 decoding to 32 bytes", () => {
    const key = generateEncryptionKey();
    const decoded = Buffer.from(key, "base64");
    expect(decoded).toHaveLength(32);
  });

  it("generates a distinct key per call", () => {
    expect(generateEncryptionKey()).not.toBe(generateEncryptionKey());
  });
});

describe("createEnvContent", () => {
  it("produces a template containing the required local-dev vars", () => {
    const content = createEnvContent();
    expect(content).toContain("DATABASE_URL=");
    expect(content).toContain("INTEGRATION_CONFIG_ENCRYPTION_KEY=");
    expect(content).toContain("E2E_BYPASS_AUTH=true");
    const keyLine = content
      .split("\n")
      .find((line) => line.startsWith("INTEGRATION_CONFIG_ENCRYPTION_KEY="));
    expect(keyLine).toBeTruthy();
    expect(keyLine.split("=")[1]).not.toBe("");
  });
});

describe("mergeEnv", () => {
  it("returns null when the encryption key is already set (no clobber)", () => {
    const existing = [
      "# my custom env",
      "DATABASE_URL=postgres://keep-me",
      "INTEGRATION_CONFIG_ENCRYPTION_KEY=already-set",
      "",
    ].join("\n");
    expect(mergeEnv(existing, { encryptionKey: "fresh" })).toBeNull();
  });

  it("fills an empty INTEGRATION_CONFIG_ENCRYPTION_KEY line in place", () => {
    const existing = [
      "DATABASE_URL=postgres://keep-me",
      "INTEGRATION_CONFIG_ENCRYPTION_KEY=",
      "NEXT_PUBLIC_APP_URL=http://localhost:3000",
    ].join("\n");
    const result = mergeEnv(existing, { encryptionKey: "fresh-key" });
    expect(result).not.toBeNull();
    const lines = result.split("\n");
    expect(lines[1]).toBe("INTEGRATION_CONFIG_ENCRYPTION_KEY=fresh-key");
    expect(lines[0]).toBe("DATABASE_URL=postgres://keep-me");
    expect(lines[2]).toBe("NEXT_PUBLIC_APP_URL=http://localhost:3000");
    expect(result).not.toContain("fresh-key=");
    expect(result).toContain("fresh-key");
  });

  it("appends the key when the variable is absent, preserving every original line in order", () => {
    const existing = [
      "# my custom env",
      "DATABASE_URL=postgres://keep-me",
      "",
    ].join("\n");
    const result = mergeEnv(existing, { encryptionKey: "fresh-key" });
    const lines = result.split("\n");
    expect(lines[0]).toBe("# my custom env");
    expect(lines[1]).toBe("DATABASE_URL=postgres://keep-me");
    expect(lines.join("\n")).toContain("INTEGRATION_CONFIG_ENCRYPTION_KEY=fresh-key");
    for (const original of existing.split("\n")) {
      expect(result).toContain(original);
    }
  });

  it("treats a commented-out key as absent", () => {
    const existing = "# INTEGRATION_CONFIG_ENCRYPTION_KEY=\nDATABASE_URL=x\n";
    const result = mergeEnv(existing, { encryptionKey: "fresh-key" });
    expect(result).toContain("INTEGRATION_CONFIG_ENCRYPTION_KEY=fresh-key");
  });

  it("preserves CRLF line endings of the original file", () => {
    const existing = "DATABASE_URL=x\r\nINTEGRATION_CONFIG_ENCRYPTION_KEY=\r\n";
    const result = mergeEnv(existing, { encryptionKey: "fresh-key" });
    expect(result).toContain("\r\n");
    expect(result).not.toContain("=\r\nINTEGRATION");
    expect(result.split("\r\n")).toContain("INTEGRATION_CONFIG_ENCRYPTION_KEY=fresh-key");
  });
});
