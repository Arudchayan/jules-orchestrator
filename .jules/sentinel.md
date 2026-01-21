# Sentinel's Journal

## 2025-05-23 - [Middleware API Exclusion]
**Vulnerability:** API routes under `/api` are explicitly excluded from `middleware.ts` authentication checks (`matcher: ["/((?!api...).*)"]`).
**Learning:** This makes all API routes public by default unless they implement their own `auth()` check. The `src/app/api/webhooks` endpoints were exposed because of this pattern.
**Prevention:** Always verify authentication explicitly in every API route handler or update middleware to include `/api` (but exclude public webhooks/auth endpoints). Prefer explicitly checking `auth()` in sensitive API routes.

## 2025-05-23 - [Missing Auth in Integrations API]
**Vulnerability:** The `src/app/api/integrations` and `src/app/api/approvals/[id]` endpoints were missing `auth()` checks.
**Learning:** Even with sanitized output (e.g. masking secrets), exposing resource existence and creation endpoints (POST) allows attackers to modify system state or map architecture.
**Prevention:** Audit all API routes for `auth()` calls. Added checks to `/api/integrations`.

## 2025-05-24 - [Unsecured Health API]
**Vulnerability:** The `/api/health` endpoint was exposed without authentication, allowing potential information disclosure (repository stats) and data tampering (posting fake metrics).
**Learning:** API routes are not covered by middleware auth checks by default and must implement `auth()` explicitly. The Health API was likely overlooked as "low sensitivity" but still exposed write access (POST).
**Prevention:** Audit all new API routes for `auth()` presence. Use the `auth()` wrapper or explicit check at the start of every route handler.
