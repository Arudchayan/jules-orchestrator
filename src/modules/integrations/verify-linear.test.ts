import { describe, expect, it } from "vitest";

import { verifyLinearSignature } from "./verify-linear";

describe("verifyLinearSignature", () => {
  const rawBody = "{\"type\":\"Issue\",\"action\":\"create\",\"data\":{\"id\":\"lin-1\",\"url\":\"https://linear.app/acme/issue/OPS-1\"}}";
  const secret = "linear-webhook-secret";
  const signature = "770e34d26a127ef18e370c934d12cf87dc0a40149c59b064d04b92ec0d2a9b8d";

  it("accepts a valid Linear-Signature HMAC fixture", () => {
    expect(verifyLinearSignature({ rawBody, secret, signature })).toBe(true);
  });

  it("accepts a sha256-prefixed Linear signature", () => {
    expect(verifyLinearSignature({ rawBody, secret, signature: `sha256=${signature}` })).toBe(true);
  });

  it("falls back to a timing-safe shared secret header", () => {
    expect(
      verifyLinearSignature({
        rawBody,
        secret,
        sharedSecretHeader: secret,
      }),
    ).toBe(true);
  });

  it("rejects a wrong shared secret header", () => {
    expect(
      verifyLinearSignature({
        rawBody,
        secret,
        sharedSecretHeader: "wrong-secret",
      }),
    ).toBe(false);
  });
});
