export type SlackOutboxMessage = {
  channel: string
  text: string
  blocks?: unknown[]
  dedupeKey: string
}

export function buildSlackOutboxMessage({
  channel,
  text,
  dedupeParts,
  blocks,
}: {
  channel: string
  text: string
  dedupeParts: readonly string[]
  blocks?: unknown[]
}): SlackOutboxMessage {
  return {
    channel,
    text,
    blocks,
    dedupeKey: dedupeParts.filter(Boolean).join(":"),
  }
}
