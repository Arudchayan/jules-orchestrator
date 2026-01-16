# Sentinel's Journal

## 2025-05-23 - [Middleware API Exclusion]
**Vulnerability:** API routes under `/api` are explicitly excluded from `middleware.ts` authentication checks (`matcher: ["/((?!api...).*)"]`).
**Learning:** This makes all API routes public by default unless they implement their own `auth()` check. The `src/app/api/webhooks` endpoints were exposed because of this pattern.
**Prevention:** Always verify authentication explicitly in every API route handler or update middleware to include `/api` (but exclude public webhooks/auth endpoints). Prefer explicitly checking `auth()` in sensitive API routes.
