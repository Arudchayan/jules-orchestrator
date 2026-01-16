# Bolt's Journal

## 2025-05-23 - [Setup]
**Learning:** This is the first entry.
**Action:** Always read the journal.

## 2025-05-23 - [Date Parsing Optimization]
**Learning:** Parsing dates with `new Date()` inside a loop is expensive. For filtering historical data (e.g. "older than 7 days"), comparing ISO 8601 strings is ~3x faster than parsing every date.
**Action:** When filtering time-series data, pre-calculate the cutoff timestamp/string and use simple comparison before parsing the full date object.
