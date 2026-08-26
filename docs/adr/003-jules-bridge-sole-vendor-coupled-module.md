# ADR 003: jules-bridge is the sole vendor-coupled module

## Status

Accepted

## Context

The product positions itself as an agent-ops control tower, and strategic review identified single-vendor coupling to `jules.googleapis.com` as the primary platform risk. Before this decision, 38 files across `src/app`, `src/components`, `src/hooks`, `src/lib`, and `src/modules/telemetry` imported `@/lib/jules-api` directly, wiring Jules-shaped types and the `JulesClient` into every layer.

Two active import paths for vendor types would make a future multi-provider architecture difficult: extracting an adapter contract later would require touching every consumer instead of one module.

## Decision

`src/modules/jules-bridge` is the only module allowed to import `@/lib/jules-api`. All other code imports the Jules client and types through the bridge facade (`@/modules/jules-bridge`).

The rule is enforced by `scripts/check-module-boundaries.mjs` ("Jules bridge seam" rule), which runs as part of `npm run inventory:boundaries` and `npm run test:all`. The co-located unit test `src/lib/jules-api.test.ts` is the only allowed exception.

No speculative adapter interface is introduced now. When a second provider arrives, the adapter contract should be extracted from the surface the bridge already exposes, not designed upfront.

## Consequences

- A future provider integration starts as a new module beside `jules-bridge`; no app, component, hook, or lib code changes.
- The boundary check fails CI on any direct `jules-api` import, preventing seam erosion.
- The facade is a pure re-export today, so this decision introduces zero runtime behavior change.
- Vendor-specific type shapes (`Session`, `Source`, `Activity`) are now reachable only through the bridge, making the eventual neutral-type extraction a single-module change.
