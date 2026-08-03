import { describe, expect, it } from "vitest";

import { verifyGithubSignature } from "./verify-github";
import { verifyLinearSignature } from "./verify-linear";
import { verifySlackSignature } from "./verify-slack";

describe("signed webhook fixtures", () => {
  it("accepts the Slack app_mention fixture signature", () => {
    const rawBody =
      "{\"type\":\"event_callback\",\"event\":{\"type\":\"app_mention\",\"text\":\"run Jules\"}}";
    const timestamp = "1710000000";
    const signature = "v0=f1ed398ca1f905375c4f04152341446a71e6d634170532cbaf2a2eb9c7429860";

    expect(
      verifySlackSignature({
        rawBody,
        signingSecret: "slack-secret",
        signature,
        timestamp,
        nowSeconds: 1710000000,
      }),
    ).toBe(true);
  });

  it("accepts the GitHub jules-orchestrator label fixture signature", () => {
    const rawBody =
      "{\"action\":\"labeled\",\"label\":{\"name\":\"jules-orchestrator\"},\"issue\":{\"number\":42}}";
    const signature = "sha256=2b0ee98414fe2e0abead589724ff5b1ac932e27595141456d4f40b4b8f8f245f";

    expect(
      verifyGithubSignature({
        rawBody,
        secret: "github-secret",
        signature,
      }),
    ).toBe(true);
  });

  it("accepts the Linear issue label fixture signature", () => {
    const rawBody =
      "{\"type\":\"Issue\",\"action\":\"update\",\"data\":{\"labels\":[{\"name\":\"jules-orchestrator\"}]}}";
    const signature = "9f41a3c28ea5a5f3931faf1c9947c6a3ddc11ff248f0bc8c67b4de6f138e9a2d";

    expect(
      verifyLinearSignature({
        rawBody,
        secret: "linear-secret",
        signature,
      }),
    ).toBe(true);
  });
});
