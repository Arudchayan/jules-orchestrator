## 2024-05-22 - IP Spoofing in Rate Limiter
**Vulnerability:** The rate limiter blindly trusted the first IP in the `X-Forwarded-For` header, allowing attackers to spoof their IP by prepending a fake IP.
**Learning:** When using `X-Forwarded-For`, the standard behavior is that proxies *append* the client IP. Therefore, the first IP is the client's original IP, but if the client sends a header, it becomes the first one. Relying on the first element without verification allows spoofing.
**Prevention:** Use platform-specific IP detection (like `req.ip` in Next.js) or prioritize headers set by trusted proxies (like `X-Real-IP`) which overwrite user input.

## 2025-05-27 - Optional Webhook Secret Vulnerability
**Vulnerability:** The GitHub integration webhook endpoint skipped signature verification if the `webhookSecret` was missing from the configuration, allowing anyone to spoof events if the integration was misconfigured.
**Learning:** Verification logic should never be conditional on the presence of the secret it validates. If the secret is missing, the system is in an insecure state and should reject requests rather than failing open.
**Prevention:** Enforce secret existence before verification. If a required secret is missing, return a 401/500 immediately. "Trust nothing, verify everything."

## 2025-05-28 - SSRF Bypass via DNS Resolution
**Vulnerability:** The SSRF protection `isSafeUrl` only validated the URL string for private IP patterns, allowing attackers to bypass it by using domain names (e.g., `localtest.me`) that resolve to loopback or private IP addresses.
**Learning:** Validating a URL string is insufficient because the HTTP client performs DNS resolution. An attacker can use a public-looking domain that resolves to a restricted internal IP.
**Prevention:** Always resolve the hostname to its IP address(es) using `dns.lookup` and validate the resolved IP against the blocklist before allowing the request. Ensure the validation covers all resolved addresses.

## 2025-05-29 - TOCTOU SSRF via Redirects
**Vulnerability:** The notification service validated URLs against private IPs but allowed `fetch` to follow redirects. An attacker could bypass the check by using a public URL that redirects to a private IP (Time-of-Check to Time-of-Use).
**Learning:** Initial URL validation is insufficient if the HTTP client automatically follows redirects to unsafe destinations. The validation only checks the first hop.
**Prevention:** Explicitly disable redirects in `fetch` calls (`redirect: 'error'`) for user-provided URLs, or implement a custom HTTP agent that validates every hop (more complex).

## 2025-05-30 - Unauthenticated Log Injection / Storage Exhaustion in Webhooks
**Vulnerability:** The webhook trigger endpoint logged the full request payload to the database even when authentication failed (missing or invalid signature) or the webhook was disabled.
**Learning:** Logging unauthenticated input in its entirety allows attackers to exhaust storage or inject malicious data into logs/databases simply by sending large payloads with invalid credentials.
**Prevention:** Sanitize or omit the payload from logs when authentication fails. Only log metadata (IP, headers) or a truncated failure message for unauthenticated requests.

## 2025-05-31 - Rate Limiting Granularity
**Vulnerability:** Broad IP-based rate limiting allows distributed attacks (botnets) to exhaust resources and creates collateral damage for users behind shared IPs (NAT).
**Learning:** Rate limiting should be multi-layered. IP limits are good for initial defense (anonymous traffic), but authenticated traffic should be limited by User ID. Specific resources (like Webhooks) should also be limited by their ID to prevent targeted flooding.
**Prevention:** Implemented user-based rate limiting for authenticated API routes and resource-based rate limiting for webhook triggers, in addition to existing IP-based limits.

## 2025-06-01 - Missing Resource Ownership Assignment (IDOR/BAC)
**Vulnerability:** The NLP workflow creation endpoint (`POST /api/workflows/nlp`) created workflows without assigning the authenticated user's ID (`userId`), resulting in orphaned resources that could be accessed by anyone or no one, depending on the implementation.
**Learning:** Authentication (checking `session`) is not Authorization. Just because a user is logged in doesn't mean the resources they create are automatically linked to them. Explicitly assigning ownership fields is critical for multi-tenant data models.
**Prevention:** Always verify that resource creation logic includes the current user's ID. Use database constraints (e.g., non-nullable foreign keys) where possible to enforce this at the schema level.

## 2025-06-02 - Unchecked Authorization in Nested Relations (IDOR)
**Vulnerability:** The approval endpoints (`approve`/`reject`) verified authentication but failed to check if the authenticated user owned the workflow associated with the approval request, allowing any user to approve any request.
**Learning:** Checking `session` only proves *who* the user is, not *what* they can do. Authorization checks must traverse relations (Approval -> WorkflowRun -> Workflow -> User) to verify ownership or permission.
**Prevention:** Always perform an authorization check against the resource owner or ACL before performing actions. Use Prisma's `include` to fetch ownership context efficiently.

## 2025-06-03 - Shallow Config Sanitization Vulnerability
**Vulnerability:** The `sanitizeConfig` function only masked sensitive keys at the top level of configuration objects, exposing secrets nested within complex structures (like integration configs).
**Learning:** Security utilities operating on arbitrary data structures (like user configs) must anticipate nested or complex shapes. Shallow processing is insufficient when data structure depth is unknown.
**Prevention:** Implement recursive traversal for sanitization functions to ensure all levels of the object hierarchy are inspected and cleaned.

## 2025-06-04 - Unscoped Data Access (BOLA/IDOR)
**Vulnerability:** The `GET /api/activity` endpoint returned all activity logs in the system without filtering by the authenticated user, exposing sensitive data across tenant boundaries.
**Learning:** `findMany` operations on shared tables (like `ActivityLog`) must always include a mandatory `where` clause scoping the query to the authenticated user or their context (team). Relying on default behavior or client-side filtering is catastrophic.
**Prevention:** Enforce strict data scoping in all list endpoints. Use the authenticated user's ID as a primary filter key in every database query that returns user-specific data.

## 2025-06-05 - Prompt Injection / Credential Leakage to AI
**Vulnerability:** The `buildAutoFixPrompt` function sent raw error messages, stack traces, and build/test outputs to the Jules AI agent. This data could contain sensitive credentials (API keys, tokens, passwords) that were exposed to a third-party AI provider, creating a critical credential leak.
**Learning:** AI prompt generation must be treated as crossing a trust boundary. Any system data included in a prompt to an external LLM should be considered public, and sensitive information must be scrubbed before transmission.
**Prevention:** Implemented a robust `redactSecrets` utility that uses regex patterns to identify and mask generic and cloud-specific credentials before incorporating system output into AI prompts.

## 2025-06-06 - Missing Authorization on In-Memory Store (IDOR/BAC)
**Vulnerability:** The `PATCH /api/scheduled-jobs/[id]` and `DELETE /api/scheduled-jobs/[id]` endpoints allowed any authenticated user to modify or delete any scheduled job. These jobs were stored in an in-memory array (`scheduledJobs`) without ownership metadata linked to the user's database session.
**Learning:** IDOR vulnerabilities frequently occur when temporary or in-memory state is introduced outside the primary database schema. Even if the primary resource (e.g., `Workflow`) is protected, related operational state must also have ownership enforced. You cannot implicitly trust that an ID provided in a request belongs to the authenticated user.
**Prevention:** Always cross-reference the requested resource's parent context (e.g., looking up the `Workflow` owner from the job's `workflowId`) in the primary database before allowing mutations on the related in-memory or transient resource.
