# Perf Budgets CI Note

Budgets live in `perf.budgets.json`.

Recommended CI gate:

```bash
npm run inventory:bundle-inbox
npm run perf:snapshot -- --route /inbox
```

Targets for Month 3 dogfood:

- `/inbox` first meaningful paint target: <1.5s on warm self-hosted deploys.
- `/sessions/[id]` warm detail target: <1.0s after inbox prefetch.
- Polling bytes: keep the M2 -40% reduction evidence in `docs/POLL_BYTES_M2.md` green.

CI should fail when route bundle size or collected vitals exceed `perf.budgets.json`; until the hosted perf runner is configured, this document is the required CI wiring note.
