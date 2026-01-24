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

## 2025-05-24 - [Conditional Signature Verification Bypass]
**Vulnerability:** The GitHub webhook handler skipped signature verification if the `x-hub-signature-256` header was missing, even when a `webhookSecret` was configured. This occurred because the check `if (config.webhookSecret && signature)` evaluated to false when `signature` was empty, bypassing the verification block.
**Learning:** Combined conditional checks can be dangerous when enforcing security controls dependent on user input (headers). If the input is missing, the control is skipped.
**Prevention:** Use nested checks or explicit guard clauses. If a secret is configured, explicitly check for the presence of the signature and reject the request if missing (`if (secret) { if (!signature) return 401; ... }`).

## 2025-05-24 - [HMAC Verification DoS]
**Vulnerability:** `crypto.timingSafeEqual` throws a `RangeError` if input buffers have different lengths, causing an unhandled exception (500 Error) when processing webhooks with malformed signatures.
**Learning:** `timingSafeEqual` is strict about input length. While this prevents timing attacks, it can become a Denial of Service vector if not wrapped in a length check or try-catch block.
**Prevention:** Always check `bufferA.length === bufferB.length` before calling `crypto.timingSafeEqual`, or catch exceptions. Return `false` on mismatch.
