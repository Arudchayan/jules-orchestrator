export type WebhookProvider = "slack" | "github" | "linear"

export type WebhookIdempotencyRule = {
  provider: WebhookProvider
  idHeader: string
  replayWindowSeconds: number
  duplicateAction: "drop" | "ack"
}

export const WEBHOOK_IDEMPOTENCY_MATRIX: readonly WebhookIdempotencyRule[] = [
  {
    provider: "slack",
    idHeader: "x-slack-request-timestamp + body hash",
    replayWindowSeconds: 300,
    duplicateAction: "ack",
  },
  {
    provider: "github",
    idHeader: "x-github-delivery",
    replayWindowSeconds: 86_400,
    duplicateAction: "drop",
  },
  {
    provider: "linear",
    idHeader: "linear-delivery",
    replayWindowSeconds: 86_400,
    duplicateAction: "drop",
  },
]

export function idempotencyRuleFor(provider: WebhookProvider): WebhookIdempotencyRule {
  switch (provider) {
    case "slack":
    case "github":
    case "linear":
      return WEBHOOK_IDEMPOTENCY_MATRIX.find((item) => item.provider === provider)!
    default: {
      const _exhaustive: never = provider
      throw new Error(`Unsupported webhook provider: ${_exhaustive}`)
    }
  }
}
