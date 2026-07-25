import { describe, expect, it, vi } from "vitest";

import {
  createMemoryReplayStore,
  verifyWebhookReplay,
} from "./replay-protection";

describe("verifyWebhookReplay", () => {
  it("accepts a fresh provider delivery nonce inside timestamp skew", () => {
    const store = createMemoryReplayStore();

    const result = verifyWebhookReplay({
      provider: "github",
      nonce: "delivery-1",
      timestampSeconds: 1_000,
      nowSeconds: 1_100,
      store,
    });

    expect(result).toEqual({ ok: true });
  });

  it("rejects a replayed delivery nonce", () => {
    const store = createMemoryReplayStore();

    verifyWebhookReplay({
      provider: "linear",
      nonce: "delivery-2",
      timestampSeconds: 1_000,
      nowSeconds: 1_000,
      store,
    });

    expect(
      verifyWebhookReplay({
        provider: "linear",
        nonce: "delivery-2",
        timestampSeconds: 1_001,
        nowSeconds: 1_001,
        store,
      }),
    ).toEqual({ ok: false, reason: "replay" });
  });

  it("rejects stale webhook timestamps", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-25T06:10:00.000Z"));

    expect(
      verifyWebhookReplay({
        provider: "slack",
        nonce: "slack-sig",
        timestampSeconds: Math.floor(Date.parse("2026-07-25T05:00:00.000Z") / 1000),
        store: createMemoryReplayStore(),
      }),
    ).toEqual({ ok: false, reason: "timestamp_skew" });

    vi.useRealTimers();
  });
});
