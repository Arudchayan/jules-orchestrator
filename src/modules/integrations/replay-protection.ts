import type { IntegrationWebhookProviderContract } from "@/modules/contracts/webhooks";

const DEFAULT_REPLAY_TTL_MS = 10 * 60 * 1000;
const DEFAULT_SKEW_SECONDS = 5 * 60;

export type ReplayRejectionReason = "missing_nonce" | "timestamp_skew" | "replay";

export type ReplayProtectionResult =
  | { ok: true }
  | { ok: false; reason: ReplayRejectionReason };

export interface ReplayStore {
  seen(key: string, nowMs: number): boolean;
  remember(key: string, expiresAtMs: number): void;
}

export interface VerifyWebhookReplayInput {
  provider: IntegrationWebhookProviderContract;
  nonce: string | null | undefined;
  timestampSeconds?: number | null;
  nowSeconds?: number;
  toleranceSeconds?: number;
  ttlMs?: number;
  store?: ReplayStore;
}

class MemoryReplayStore implements ReplayStore {
  private readonly entries = new Map<string, number>();

  seen(key: string, nowMs: number): boolean {
    this.prune(nowMs);
    return (this.entries.get(key) ?? 0) > nowMs;
  }

  remember(key: string, expiresAtMs: number): void {
    this.entries.set(key, expiresAtMs);
  }

  private prune(nowMs: number) {
    for (const [key, expiresAtMs] of this.entries.entries()) {
      if (expiresAtMs <= nowMs) this.entries.delete(key);
    }
  }
}

const defaultReplayStore = new MemoryReplayStore();

export function createMemoryReplayStore(): ReplayStore {
  return new MemoryReplayStore();
}

export function verifyWebhookReplay({
  provider,
  nonce,
  timestampSeconds,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = DEFAULT_SKEW_SECONDS,
  ttlMs = DEFAULT_REPLAY_TTL_MS,
  store = defaultReplayStore,
}: VerifyWebhookReplayInput): ReplayProtectionResult {
  const normalizedNonce = nonce?.trim();
  if (!normalizedNonce) return { ok: false, reason: "missing_nonce" };

  if (timestampSeconds !== undefined && timestampSeconds !== null) {
    if (!Number.isFinite(timestampSeconds)) return { ok: false, reason: "timestamp_skew" };
    if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
      return { ok: false, reason: "timestamp_skew" };
    }
  }

  const nowMs = nowSeconds * 1000;
  const key = `${provider}:${normalizedNonce}`;
  if (store.seen(key, nowMs)) return { ok: false, reason: "replay" };

  store.remember(key, nowMs + ttlMs);
  return { ok: true };
}
