# Month 2 Sync SSE Strategy

## Goal

Reduce inbox polling pressure while keeping operators aware of fresh Jules sync data.
Month 2 introduces an authenticated Server-Sent Events stream at `/api/inbox/stream`
that can notify the client when the persisted Jules ingest cursor advances.

## Current Foundation

- The stream requires the normal app session before opening.
- It emits heartbeat comments every 15 seconds so intermediaries and browsers keep
  the connection alive.
- If `DATABASE_URL` is not configured, the route does not touch Prisma and only
  emits heartbeats.
- If a database is configured, the route polls the `IngestCursor` row keyed by
  `jules-sessions` and emits `event: sync` when `lastSuccessAt` changes.
- SSE event ids use the `lastSuccessAt` ISO string. Browser reconnects send the
  `Last-Event-ID` header automatically; the route currently uses that value to
  suppress the duplicate initial `sync` event.
- The `useInboxStream` hook connects with `EventSource` and invalidates the shared
  Jules sessions catalog query unless callers provide an explicit `onEvent`
  handler.

## Polling Reduction Path

1. Keep the existing React Query polling while the stream proves stable in
   production. The stream is additive and does not change the existing inbox
   refresh interval yet.
2. Track stream connection errors, reconnect churn, and sync event frequency.
   If the stream is reliable, increase the active catalog refetch interval and
   rely on `event: sync` to trigger immediate invalidation after server ingest.
3. Move the sync producer from periodic cursor polling inside the stream to a
   push-style notifier when the ingest job records a successful cursor update.
   The SSE event contract can stay the same: `event: sync` plus
   `{ "lastSuccessAt": "<iso>" }`.
4. Keep heartbeats even after push notifications exist. Heartbeats are connection
   liveness, while `sync` events are data freshness.

## Operational Notes

- The stream is per-authenticated browser session and should not be used for
  anonymous health checks.
- Reverse proxies should avoid buffering `text/event-stream`; the route sends
  `X-Accel-Buffering: no` and `Cache-Control: no-cache, no-transform`.
- If the database is unavailable during a poll, the route logs a warning and keeps
  the stream open so clients do not churn on transient telemetry failures.
