import { describe, expect, it } from "vitest";

import { verifyGithubSignature } from "./verify-github";

describe("verifyGithubSignature", () => {
  const rawBody =
    "{\"action\":\"completed\",\"workflow_run\":{\"id\":123,\"html_url\":\"https://github.com/acme/repo/actions/runs/123\"}}";
  const secret = "github-webhook-secret";
  const signature = "sha256=7802b08965669a367e4a6eae25d0c9636f6ed2e09d8ba42085483fdf2093ea5e";

  it("accepts a valid X-Hub-Signature-256 fixture", () => {
    expect(verifyGithubSignature({ rawBody, secret, signature })).toBe(true);
  });

  it("rejects a signature with the wrong algorithm prefix", () => {
    expect(
      verifyGithubSignature({
        rawBody,
        secret,
        signature: signature.replace("sha256=", "sha1="),
      }),
    ).toBe(false);
  });

  it("rejects malformed hex without throwing", () => {
    expect(verifyGithubSignature({ rawBody, secret, signature: "sha256=not-hex" })).toBe(false);
  });
});
