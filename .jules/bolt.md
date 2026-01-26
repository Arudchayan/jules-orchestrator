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
