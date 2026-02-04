// Simple in-memory outbound rate limit tracker for external API calls.

interface RateLimitState {
  nextAllowedAt: number;
  retryAfterMs: number;
}

class OutboundRateLimiter {
  private readonly states = new Map<string, RateLimitState>();

  async waitForSlot(key: string): Promise<void> {
    const state = this.states.get(key);
    if (!state) return;
    const now = Date.now();
    if (state.nextAllowedAt > now) {
      const delayMs = state.nextAllowedAt - now;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  recordLimit(key: string, retryAfterMs: number): void {
    const now = Date.now();
    const nextAllowedAt = now + retryAfterMs;
    this.states.set(key, { nextAllowedAt, retryAfterMs });
  }
}

export const outboundRateLimiter = new OutboundRateLimiter();
