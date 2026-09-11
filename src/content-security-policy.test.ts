import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest runs with the repo root as cwd.
const nextConfigPath = join(process.cwd(), "next.config.ts");

function scriptSrcDirective(): string {
  const source = readFileSync(nextConfigPath, "utf8");
  const match = source.match(/"script-src[^"]*"/);
  if (!match) throw new Error("script-src directive not found in next.config.ts");
  return match[0];
}

describe("Content-Security-Policy script-src", () => {
  it("does not allow unsafe-eval or arbitrary remote scripts", () => {
    const scriptSrc = scriptSrcDirective();
    expect(scriptSrc).toContain("'self'");
    expect(scriptSrc).not.toContain("unsafe-eval");
    expect(scriptSrc).not.toContain("https:");
  });
});
