# Poll bytes M2

## Methodology

`scripts/measure-poll-bytes.mjs` estimates polling bytes per interval from the M2 architecture:

- before: each visible session depended on live Jules catalog/detail polling;
- after: inbox uses compact snapshot cards, SSE invalidates on sync/transition changes, and session detail polling runs only while the page is visible and the session is non-terminal.

Run with defaults:

```bash
node scripts/measure-poll-bytes.mjs
```

Override estimates with live traces when available:

```bash
POLL_BYTES_SESSION_COUNT=500 \
POLL_BYTES_DETAIL_BYTES=24000 \
POLL_BYTES_SNAPSHOT_CARD_BYTES=1400 \
POLL_BYTES_ACTIVE_DETAIL_SHARE=0.18 \
node scripts/measure-poll-bytes.mjs
```

## Recorded M2 estimate

Default estimate:

- Before: `500 * 24,000 = 12,000,000` bytes per interval.
- After: `500 * 1,400 + 90 * 24,000 = 2,860,000` bytes per interval.
- Reduction: `76.2%`.

The M2 target was `-40%`; the architecture change clears that target by shifting the inbox to snapshots and reserving high-byte detail polling for visible active sessions.
