# Bolt's Journal

This journal records CRITICAL learnings about performance in this codebase.

## 2024-05-21 - [Initial Setup]
**Learning:** Performance journal established.
**Action:** Record specific performance patterns and bottlenecks found in this codebase.

## 2024-05-21 - [React Render Optimization]
**Learning:** `toLocaleString()` in render loops (like session lists) is a significant bottleneck as it parses locale options on every call.
**Action:** Use a shared `Intl.DateTimeFormat` instance defined outside the component for O(1) formatting overhead.

## 2024-05-21 - [Filtering Optimization]
**Learning:** Filtering lists on every render (even when data hasn't changed) causes unnecessary CPU usage, especially with derived state.
**Action:** Use `useMemo` for filtered lists and hoist constant lookup sets (like `ACTIVE_STATES`) outside the component to avoid O(N) allocations.

## 2026-01-30 - [Markdown Rendering Optimization]
**Learning:** `react-markdown` re-mounts the entire component tree if the `components` prop reference changes, causing massive DOM thrashing in chat feeds.
**Action:** Always define `components` and `remarkPlugins` outside the component or use `useMemo` to ensure referential stability.

## 2025-05-22 - [Consolidated Derived State]
**Learning:** Redundant loops over the same dataset (e.g. `sessions`) for different UI components (charts vs stats) are common.
**Action:** Fusion of derived state calculations into a single pass returns a comprehensive data object, reducing O(N) operations and intermediate allocations.

## 2025-05-23 - [Date Parsing Optimization]
**Learning:** `new Date(string)` inside large loops (e.g. 10k items) is expensive (~0.7ms/item -> 7s for 10k). Parsing ISO 8601 strings to Date objects just to check time buckets is wasteful.
**Action:** Pre-calculate UTC ISO string boundaries for the target time windows and use lexicographical string comparison (`>=`, `<`) to bucket items. This improved performance by ~4.7x in `session-charts.ts`.

## 2025-05-23 - [Database Aggregation]
**Learning:** Fetching full datasets (e.g., `IntegrationEvent`, `WorkflowRun`) just to perform in-memory counting is a significant memory and network bottleneck.
**Action:** Use Prisma's `groupBy` and `_count` to perform aggregation at the database level, reducing data transfer from O(N) to O(1) relative to dataset size.

## 2025-06-15 - [Cron Scheduler Optimization]
**Learning:** Brute-force minute-by-minute iteration for next/last run calculations (O(MinutesInYear)) is extremely slow (~100ms per check for annual schedules) and scales poorly with distance to the next event.
**Action:** Implement a field-skipping algorithm (Month -> Day -> Hour -> Minute) to jump over invalid time ranges, reducing complexity to O(1) relative to time span (constant number of field checks). Improved performance by ~86x.

## 2025-06-25 - [Zustand Storage Check Optimization]
**Learning:** Synchronous `JSON.stringify` inside Zustand's `persist` middleware (specifically in `partialize`) runs on every state update, causing main thread blocking during rapid updates.
**Action:** Debounce side-effects like storage size checks using `setTimeout` to move the expensive serialization out of the critical update path.

## 2025-06-25 - [Filter Loop String Normalization]
**Learning:** Calling `String.prototype.toLowerCase()` inside a `.filter` or `.map` loop repeatedly evaluates the same value for loop invariants, causing redundant object allocation and performance overhead.
**Action:** Always lift invariant string manipulations, such as the `search` query's `.toLowerCase()`, outside of iterative loops.

## 2025-06-25 - [Filter Loop Date Parsing]
**Learning:** Calling `Date.parse()` inside a `.filter` or `.map` loop repeatedly evaluates the same value for loop invariants, causing redundant computation and performance overhead.
**Action:** Always lift invariant string manipulations, such as `Date.parse()` or `.toLowerCase()`, outside of iterative loops.
