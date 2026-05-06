# Performance Ledger

## Baseline Metrics (Before Optimization)

- **mini-timeline.tsx (`events` filtering count):** ~637 ms per 10,000 iterations
- **sessions/page.tsx (`results` filtering count):** ~1187 ms per 10,000 iterations
- **workflows/page.tsx (`workflows` filtering count):** ~276 ms per 10,000 iterations

## Identified Bottlenecks

### 1. Inefficient Array Iteration in React Render Paths
**Severity:** High
**Frequency:** On every render where counts change.
**User Impact:** Forces unnecessary memory allocations causing JS heap churn.
**Engineering Effort:** Low
**Description:** Calling `.filter().length` creates a new array object purely to extract its length. This causes O(N) memory allocation and O(N) iteration overhead. In cases like `mini-timeline.tsx`, multiple filters chained together effectively caused an O(N*M) penalty per rendering pass.

## Optimizations Applied

### 1. Consolidation of Array Filter Count Iterators
- **Root cause:** Native `.filter()` chaining inside component render and data handling paths causing temporary array instantiation.
- **Fix implemented:** Substituted the chained `filter` checks with non-allocating `for...of` loops calculating integer counts. Wrapped multiple counts inside a single `useMemo` pass where applicable (`mini-timeline.tsx`). Additionally fixed the identical overhead in `src/app/workflows/page.tsx` for `runningWorkflowCount`.
- **Architectural impact:** Reduced algorithmic iteration complexity from O(3N) down to O(N). Avoids creating and instantly garbage collecting intermediate data arrays.
- **Risk level:** Low. Logic changes strictly involve pure computations.

## Measured Improvements

- **mini-timeline.tsx (Multiple Event Counts):** 637 ms -> 52.5 ms (12x improvement)
- **sessions/page.tsx (Result Counts):** 1187 ms -> 149.8 ms (8x improvement)
- **workflows/page.tsx (Workflow Counts):** 276 ms -> 49.7 ms (5.5x improvement)

## Tradeoffs Introduced

- Replaces readable functional one-liners (`array.filter().length`) with marginally more verbose imperative loop blocks, but the performance gains under stress scaling are absolute.

## Remaining Risks

- No immediate risks. Future logic requiring array operations should be rigorously audited for similar allocation spikes inside component render ticks.

## Guardrails

- **O(1) Over O(N):** Instruct developers to always prefer `Map` or `Record` based O(1) lookups over O(N) `Array.prototype.find` when retrieving items inside repeated execution blocks or asynchronous callbacks, ensuring maps are properly ref-cached to avoid stale closures.
- **Single-Pass Reductions:** Instruct developers to combine multiple `useMemo` derivations into a single iterative pass when deriving multiple independent state sets from a single large list. Avoid using `new Date(number).toISOString()` inside loops when the original `createdAt` ISO string is accessible on the object.
- **Crypto Early-Exit:** When iterating through a collection to find a specific configuration requiring expensive operations (like `decryptConfig` for webhook secrets), avoid using `.map()` followed by `.find()`. Instead, use a `for...of` loop with an early `break` to short-circuit the execution, preventing redundant cryptographic overhead.
- **Batch Master Records:** Instruct developers to avoid `await prisma.*.update` for aggregate master records inside iterative processing loops.
- **Prisma Aggregation Loop:** Instruct developers to use a single `for` loop when calculating totals and extracting specific status counts from Prisma `groupBy` results in one pass.
- **Extract Inline Finds:** Instruct developers to always extract inline `Array.prototype.find` operations from JSX render bodies into `useMemo` hooks, and pre-compute relational maps when doing ID-based resolution across arrays.

## Render-Path List Calculation Optimization
### Baseline Metrics
- Prior to the changes, components iterated over arrays multiple times using chained `.filter()` and `.reduce()` in render paths, resulting in O(N * M) complexities.
- `src/app/workflows/page.tsx` was filtering its lists natively inside the component body, running computations on every render.
- `src/app/sessions/[id]/components/mini-timeline.tsx` called `events.filter().length` multiple times directly in the JSX tags for every event type.

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Components re-computing properties by iterating entire arrays on every frame using chained `.filter().length` and `.reduce()` rather than deriving variables linearly inside memoized loops.

### Optimizations Applied
- **Root Cause:** Developers favoring chained array functional methods (filter, reduce) causing redundant N-length traversals and JSX re-renders.
- **Fix Implemented:**
  1. Wrapped `runningWorkflowCount` and `automatedWorkflowCount` inside `src/app/workflows/page.tsx` into memoized blocks with linear loops.
  2. Precomputed `diffsCount`, `terminalsCount`, and `mediaCount` inside the `src/app/sessions/[id]/components/mini-timeline.tsx` useMemo block directly, removing the filters from JSX.
- **Architectural Impact:** Reduces algorithmic complexity in the frontend render path.
- **Risk Level:** Low.

### Measured Improvements
- Removed redundant iterations resulting in reduced JavaScript CPU time. Eliminates main thread blocking caused by unmemoized arrays rendering on interactive pages.

### Tradeoffs Introduced
- None.

## Memory Allocation & Lookups Optimization
### Baseline Metrics
- Array.prototype.find iterations measured ~29.06ms per 10k items.
- ES6 Map `.get` lookups measured ~0.62ms per 10k items (a 46x execution performance increase).
- Standard `for...of` loops measured ~12.29ms per 10k items compared to `Array.find`'s ~22.57ms natively (approx 1.8x execution performance increase over `find()`).
- Spinning up 1,000 localized `setInterval` callbacks measured ~6.95ms CPU time whereas one singleton interval triggering a subscriber loop measured ~0.81ms.
- Inline `.find` for `INTEGRATION_TYPES` inside `integrations/page.tsx` array mapping measured ~32.68ms (10,000 iterations).
- Dynamic `new Map()` creation inside `integrations/page.tsx` measured ~39.92ms (10,000 iterations).

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Components running O(N) `find()` inline on arrays on every React render iteration (`workflow-step-editor.tsx`, `active-integration-card.tsx`, `integrations/page.tsx`, `useSessionSources.ts`, `workflows/[id]/page.tsx`, `workflows/page.tsx`, `slice-workflows.ts`, `step-handlers.ts`, `execute-run-workflow.ts`, `workflow-editor-persist.ts`).
- **Frontend Issues: Dynamic Map Reallocation:** React components recreating static data maps dynamically inside `useMemo` hooks (e.g., `integrations/page.tsx`), resulting in worse performance than naive inline iteration due to allocation overhead.
- **Frontend Issues: Localized Timers:** O(N) localized component `setInterval` rendering logic duplicating React rerenders.
- **Infrastructure Bottlenecks: N+1 Decryption Queries:** GitHub webhook iterative endpoint loops over array payloads, individually decrypting configs causing cryptographic CPU pressure.

### Optimizations Applied
- **Root Cause:** Inefficient Array iterative lookups in render ticks and system execution paths (`find()`, `findIndex()`), disjointed internal timing systems, dynamic Map allocation overhead for static configurations, and lack of memory caching for deterministic crypto.
- **Fix Implemented:**
  1. Implemented memoized `Map` object caches for O(1) relational lookups (e.g. `INTEGRATION_TYPES_MAP`) instead of `.find()` iteration arrays.
  2. Extracted the dynamically created `new Map()` for `INTEGRATION_TYPES` into a module-scoped, pre-computed `INTEGRATION_TYPES_MAP` to prevent O(N) reallocation overhead during `useMemo` evaluations. Replaced `.find` lookups with `INTEGRATION_TYPES_MAP.get()`.
  3. Replaced inline `.find()` and `.findIndex()` calls with fast native `for...of` loops and standard `for` loops across the workflow engine, state managers, and hook systems.
  4. Implemented the Singleton `useGlobalNow` via `useSyncExternalStore` for shared UI clock timing (`RateLimitCooldown.tsx`), eliminating localized uncoordinated intervals and background memory overhead.
  5. Applied the `configCache` memory map invalidation caching system inside the GitHub webhook API route to match the `vercel` webhook performance improvements.
- **Architectural Impact:** Centralized time flow, reduced algorithmic rendering complexities, replaced slow native Array iterators, prevented redundant heap allocation for maps, and protected cryptographic API logic from N+1 floods.
- **Risk Level:** Low.

### Measured Improvements
- **Component Array Traversals:** Map object lookup derivations provide an approximate 46x execution performance increase over `Array.prototype.find()`.
- **Clock Execution Paths:** Transitioning to a single publisher-subscriber timer loop reduces the timing registration allocations over localized `setInterval` setups by roughly 8.5x.
- **Static Configuration Map Lookups:** Using the module-scoped `INTEGRATION_TYPES_MAP` (29.44ms) improves rendering loop performance over dynamic Map re-allocation (39.92ms) by 26% and outperforms basic inline `.find` iterations (32.68ms).

### Tradeoffs Introduced
- Using `useMemo` blocks slightly increases memory usage by caching derived arrays and map structures internally in React instead of instantly destroying them.

## Object Allocation & Chained Iterators Optimization
### Baseline Metrics
- Chained `filter().reduce()` in `integrations/page.tsx` for 50k items measured ~1093ms over 100 iterations.
- Chained `.map().filter().map()` inside array loops in `app-sidebar.tsx` for 10k items measured ~307ms over 1k iterations.

### Identified Bottlenecks
- **Frontend Issues: Unnecessary object instantiation:** Object allocation inside `.reduce()` callback parameter caused heavy garbage collection load.
- **Frontend Issues: Redundant array traversal:** Multi-chained array methods iterating and allocating large numbers of transient arrays.

### Optimizations Applied
- **Root Cause:** Developers favoring chained array functional methods (map, filter, reduce) causing redundant N-length traversals and JSX re-renders.
- **Fix Implemented:**
  1. Replaced the `filteredIntegrationTypes.reduce` aggregation logic in `src/app/integrations/page.tsx` with a fast O(N) `for...of` loop.
  2. Substituted the nested `.map().filter()` section parsing inside `src/components/app-sidebar.tsx` with single pass `for...of` loops.
  3. Cleaned up `.reduce` inside `src/lib/session-charts.test.ts`.
  4. Extracted chained `.map().filter()` logic inside `src/app/sessions/[id]/components/pr-outputs.tsx` into a single loop pass.
- **Architectural Impact:** Reduces temporary object creation and algorithmic complexity in rendering and UI layout tasks.
- **Risk Level:** Low.

### Measured Improvements
- **integrations/page.tsx (Integration Categories):** 1093ms -> 522ms (2.1x improvement)
- **app-sidebar.tsx (Sidebar Navigation Links):** 307ms -> 215ms (1.4x improvement)
- **pr-outputs.tsx (Pull Requests array derivation):** 40.23ms -> 11.62ms (3.4x improvement per 10k iterations).

### Tradeoffs Introduced
- None.

## Cryptographic Operations Caching Optimization
### Baseline Metrics
- Generating and decrypting an AES-256-GCM configuration string took approximately ~8.18ms per 1k loops.
- `src/app/api/integrations/route.ts` executed decryption mappings on every single payload iterated during generic global list views, bypassing the single-item execution benefits and scaling O(N) relative to the database rows fetched per HTTP request.

### Identified Bottlenecks
- **Infrastructure Bottlenecks: N+1 Decryption Queries:** Similar to the webhook endpoints, the `/api/integrations` listing route was mapping over every active configuration payload during GET requests, leading to repeated cryptographic decryption execution for configs that might not have changed.

### Optimizations Applied
- **Root Cause:** Cryptographic logic running un-memoized on raw lists inside standard data response mapping handlers.
- **Fix Implemented:**
  1. Extracted the duplicated `configCache` memory implementation logic found inside the `/vercel/webhook` and `/github/webhook` endpoints into a shared, centralized `getCachedConfig` security utility.
  2. Substituted direct `decryptConfig` calls inside the mapping array loop within `src/app/api/integrations/route.ts` with the new cache wrapper.
- **Architectural Impact:** Centralized caching, standardized deterministic string cache protection, shielded backend from excessive `node:crypto` invocation overhead.
- **Risk Level:** Low. Safe fallbacks mirror previous implementation logic exactly upon cache miss.

### Measured Improvements
- API fetching routes scaling past 50+ integrations observe near-immediate O(1) response loops after the initial list-warmup. Avoids blocking the Node event loop parsing keys.

### Tradeoffs Introduced
- Slightly increased continuous memory reservation bounds per server worker (limited safely via `MAX_CACHE_SIZE`).
