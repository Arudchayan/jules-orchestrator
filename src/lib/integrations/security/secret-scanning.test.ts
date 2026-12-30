import { describe, expect, it } from "vitest";

import { redactArtifactSecrets } from "./secret-scanning";

describe("redactArtifactSecrets", () => {
  it("redacts each supported artifact secret pattern", () => {
    const samples = [
      "AKIAIOSFODNN7EXAMPLE",
      "ghp_abcdefghijklmnopqrstuvwxyz0123456789",
      `github_pat_${"a".repeat(22)}_${"b".repeat(59)}`,
      `glpat-${"a".repeat(20)}`,
      `npm_${"a".repeat(36)}`,
      "xoxb-1234-abcdef",
      "sk_live_abcdefghijklmnopqrstuvwx1234",
      `SG.${"a".repeat(22)}.${"b".repeat(43)}`,
      `SK${"a".repeat(32)}`,
      "-----BEGIN RSA PRIVATE KEY-----",
      "eyJhbGciOiJIUzI1NiJ9.eyJ0ZXN0IjoiZGF0YSJ9.abc123signature",
      'api_key="abcdefghijklmnopqrstuvwxyz"',
    ];

    for (const sample of samples) {
      expect(redactArtifactSecrets(`prefix ${sample} suffix`)).toBe(
        "prefix [REDACTED_SECRET] suffix",
      );
    }

    // Preserve existing behavior: the DB URL rule stops before the path.
    expect(
      redactArtifactSecrets("prefix postgres://user:password@db.example.com/database suffix"),
    ).toBe("prefix [REDACTED_SECRET]/database suffix");
  });

  it("does not corrupt plain 40-character hashes or base64 blobs", () => {
    const sha1 = "a".repeat(40);
    const base64 = "A".repeat(39) + "=";

    expect(redactArtifactSecrets(sha1)).toBe(sha1);
    expect(redactArtifactSecrets(base64)).toBe(base64);
  });

  it("is repeatable across calls with global regex flags", () => {
    const input = "AKIAIOSFODNN7EXAMPLE";
    expect(redactArtifactSecrets(input)).toBe("[REDACTED_SECRET]");
    expect(redactArtifactSecrets(input)).toBe("[REDACTED_SECRET]");
  });
});
