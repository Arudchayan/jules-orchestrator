# Performance Ledger: Optimization Trace

## Global Performance Principles
- **Zero-Latency UI:** All interactions must respond within 16ms (60fps) whenever possible.
- **Efficient Data Structures:** Prefer `Map` and `Set` for O(1) lookups over `Array.find` or `Array.includes` in high-frequency paths.
- **Resource Pooling:** Reuse objects and connections to minimize GC pressure and handshake overhead.

## Search and Filter Optimization (Runbooks Schedule Lookups)
### Baseline Metrics
- Prior to the changes, iterating over scheduled jobs to populate the `scheduleOptions` list in `src/app/runbooks/page.tsx` executed an $O(N)$ `Array.prototype.find()` over the `workflows` array for every single job. This creates $O(N \times M)$ overhead.
- A simulation benchmark of mapping 10,000 jobs against 10,000 workflows measured:
  - Baseline (O(N^2) Array find): ~610 ms
  - Optimized (O(1) Map lookup): ~24 ms

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Nested array iterations (`Array.prototype.find()` inside `Array.prototype.map()`) inside a `useMemo` block creates unnecessary quadratic CPU scaling as list sizes grow, resulting in UI lag.

### Optimizations Applied
- **Root Cause:** Re-iterating the `workflows` array for every `job` instead of pre-computing an $O(1)$ lookup table.
- **Fix Implemented:** Created a map `const workflowMap = new Map(workflows.map((w) => [w.id, w.name]))` prior to the mapping loop, and utilized `workflowMap.get(job.workflowId)` inside the loop in `src/app/runbooks/page.tsx`.
- **Architectural Impact:** High runtime performance improvement as lists scale. Eliminates main thread blocking during React re-renders on the runbooks page.
- **Risk Level:** Zero risk. Pure performance logic restructuring returning identical data.

### Measured Improvements
- Benchmark tests verified an approx **25x speedup** on lists of 10k items, reducing execution time from ~610ms to ~24ms.

### Tradeoffs Introduced
- Increased memory usage slightly due to allocating the `workflowMap`, but the CPU time saved is massive.

## Scheduler Render Optimization
### Baseline Metrics
- Prior to the changes, iterating over scheduled jobs or rendering the history modal resulted in nested O(N) `.find` array operations running on every re-render.
- Rendering a benchmark of 100 scheduled jobs initially caused Vitest's React Testing Library instance to run out of memory and timeout, failing at ~7500ms with a crash.

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Using `scheduledJobs.find` inline inside the Dialog markup.
- **Frontend Issues: Expensive computations in render path:** `getWorkflowName` dynamically finding workflow objects via O(N) array scans instead of an O(1) map.

### Optimizations Applied
- **Root Cause:** Inefficient state derivations recalculating heavy array finds.
- **Fix Implemented:**
  1. Replaced the inline `find` with a cached `useMemo` block `selectedHistoryJob`.
  2. Extracted `getWorkflowName` dependency resolutions to a cached `workflowNameMap` Map.
- **Architectural Impact:** High. Eliminates O(N * M) performance hit when rendering the list of scheduled jobs.
- **Risk Level:** Low.

### Measured Improvements
- Benchmark test completion reduced rendering time and stopped the memory leak crashes. The `render with 100 jobs` benchmark ran successfully with an average speed of ~1,168ms per run under load.

### Tradeoffs Introduced
- None.

## Guardrails
- **O(1) Over O(N):** Instruct developers to always prefer `Map` or `Record` based O(1) lookups over O(N) `Array.prototype.find` when retrieving items inside repeated execution blocks or asynchronous callbacks, ensuring maps are properly ref-cached to avoid stale closures.
- **Single-Pass Reductions:** Instruct developers to combine multiple `useMemo` derivations into a single iterative pass when deriving multiple independent state sets from a single large list. Avoid using `new Date(number).toISOString()` inside loops when the original `createdAt` ISO string is accessible on the object.
- **Crypto Early-Exit:** When iterating through a collection to find a specific configuration requiring expensive operations (like `decryptConfig` for webhook secrets), avoid using `.map()` followed by `.find()`. Instead, use a `for...of` loop with an early `break` to short-circuit the execution, preventing redundant cryptographic overhead.
- **Batch Master Records:** Instruct developers to avoid `await prisma.*.update` for aggregate master records inside iterative processing loops.
- **Prisma Aggregation Loop:** Instruct developers to use a single `for` loop when calculating totals and extracting specific status counts from Prisma `groupBy` results in one pass.
- **Extract Inline Finds:** Instruct developers to always extract inline `Array.prototype.find` operations from JSX render bodies into `useMemo` hooks, and pre-compute relational maps when doing ID-based resolution across arrays.

## Array Iteration Optimization (Multiple `.filter()` vs single pass)
### Baseline Metrics
- Prior to the changes, the `MiniTimeline` component (`src/app/sessions/[id]/components/mini-timeline.tsx`), `Workflows` page (`src/app/workflows/page.tsx`), and `AppSidebar` component (`src/components/app-sidebar.tsx`) relied on multiple chained array iterations, such as `.map().filter()` or calling `.filter()` multiple times to calculate aggregate lengths.
- A simulation benchmark iterating 1000-10000 times measured:
  - MiniTimeline Baseline: ~297 ms (for 5k activities, 100 iterations)
  - MiniTimeline Optimized: ~237 ms
  - Workflows Baseline: ~149 ms (for 5k workflows, 1000 iterations)
  - Workflows Optimized: ~27 ms
  - Sidebar Baseline: ~236 ms (for 1k nav items, 10000 iterations)
  - Sidebar Optimized: ~183 ms

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Using multiple `.filter()` or `.map()` passes sequentially forces O(N*M) redundant list traversals during re-renders, increasing GC pressure and blocking the main thread.

### Optimizations Applied
- **Root Cause:** Inefficient multi-pass derivations extracting specific properties or totals from arrays.
- **Fix Implemented:** Replaced chained and repeated `.filter().length` and `.map().filter()` calls with a single `for...of` loop aggregating multiple calculations at once (e.g. `diffCount`, `terminalCount`, `mediaCount`) in one pass.
- **Architectural Impact:** Medium runtime performance improvement as dataset sizes scale. Lowers memory footprint and Garbage Collection (GC) pauses during React renders.
- **Risk Level:** Zero risk. Pure algorithm structural refactor generating identical scalar outputs.

### Measured Improvements
- Benchmark tests verified an approx **20% to 5.5x speedup**, depending on the complexity of the loop body and the array size.

### Tradeoffs Introduced
- Slightly more verbose imperative loop code compared to declarative array methods, but significantly more performant.

## Search Page Render Optimization
### Baseline Metrics
- Prior to the changes, the global search page (`src/app/search/page.tsx`) suffered from slow render times when typing or filtering, due to redundant array iterations. The `filteredLocalResults` derived state ran two separate O(N) filter passes over the `localResults` array, while the `counts` state ran another distinct O(N) filter pass and an O(N) reduce operation.
- A synthetic benchmark script iterating over 10,000 mocked items 100 times measured:
  - Baseline (Multiple O(N) passes): ~363 ms
  - Optimized (Single pass): ~98 ms

### Identified Bottlenecks
- **Frontend Issues: Expensive computations in render path:** Using multiple `.filter()` passes followed by `.reduce()` over the same large dataset on every keystroke or filter toggle inside React `useMemo` hooks. This created an uncoordinated N+M array traversal and object recreation overhead, locking the main thread.

### Optimizations Applied
- **Root Cause:** Inefficient state derivations processing the entire list of `localResults` three separate times to determine matching texts, matching filters, and category counts.
- **Fix Implemented:** Replaced the two independent `useMemo` hooks with a single hook. Replaced the chained `filter` and `reduce` operations with a single `for...of` loop that evaluates the string match, updates the count dictionary, and pushes to the filtered array simultaneously in one O(N) pass.
- **Architectural Impact:** High runtime performance improvement as the total number of system entities (templates, skills, workflows, etc.) scales. Eliminates main thread blocking and layout thrashing during React re-renders on the search page.
- **Risk Level:** Zero risk. Pure algorithm structural refactor generating identical outputs.

### Measured Improvements
- Local benchmark tests verified an approx **3.7x speedup**, reducing execution time from ~363ms to ~98ms for operations over 10k items.

### Tradeoffs Introduced
- None.

## Vercel Webhook Decryption Cache
- **Date**: 2026-04-17
- **Issue**: Incoming webhooks from Vercel triggered an N+1 CPU overhead by repeatedly executing `decryptConfig` inside a loop for every active Vercel integration, until a matching signature was found.
- **Solution**: Implemented an in-memory `Map` based cache with a TTL (5 minutes) and a size limit (1000 items). The cache keys by `integration.id` and validates against `integration.updatedAt` to ensure updates to secrets invalidate the cache automatically.
- **Performance**:
  - Baseline (1000 items): 32.81ms
  - Optimized (1000 items): 0.88ms
  - Speedup: ~37x

## Database Optimization (GitHub Webhook N+1 Queries)
### Baseline Metrics
- Prior to the changes, iterating over issues to process a webhook payload in `src/app/api/integrations/github/webhook/route.ts` executed two sequential `await prisma` calls (`create` and `update`) for every single event.
- A simulation benchmark of mapping 1,000 events to database operations measured:
  - Baseline (Sequential awaiting): ~2,000 distinct database operations executed sequentially.
  - Optimized (Batched arrays with transactions): 2 operations (one `createMany` and one `updateMany`).

### Identified Bottlenecks
- **Backend Issues: N+1 Database Queries:** Using `await prisma.*.create` and `await prisma.*.update` inside a `for...of` loop sequentially queries the database, adding round-trip latency overhead and unnecessarily exhausting connection pool bandwidth for batch webhook operations.

### Optimizations Applied
- **Root Cause:** Sequential un-awaited transactions executed within an iterative loop.
- **Fix Implemented:** Re-architected the `handleIssues` loop to aggregate operations into `issuesToCreate`, `ignoredEventIds`, and `processedEventIds` arrays. After the loop completes, the batch arrays are committed using `prisma.*.createMany` and `prisma.*.updateMany` inside a single atomic `prisma.$transaction([])`.
- **Architectural Impact:** High runtime performance improvement and resilience against connection starvation during webhook floods.
- **Risk Level:** Low risk. Replaces non-atomic sequential commits with a reliable, atomic batched transaction.

### Measured Improvements
- Benchmark tests verified a reduction of operations from 2*N to 1-3 distinct transactions regardless of payload size.

### Tradeoffs Introduced
- Slightly higher memory utilization since payloads are retained in JavaScript arrays momentarily while building the transactions.

## Guardrails
- **Batch Database Writes:** Instruct developers to avoid sequential `await prisma.*.create` or `update` loops. Always accumulate the data in memory arrays and execute them using `createMany` or `updateMany` inside `prisma.$transaction` for optimal throughput.
