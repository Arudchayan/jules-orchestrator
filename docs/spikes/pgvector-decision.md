# Spike: pgvector decision

## Question

Should self-host require `pgvector` for similar failure search?

## Decision

Do not require `pgvector` for Ops GA. Use PostgreSQL full-text search with a generated
`tsvector` column on `JulesSessionSnapshot.failReasonRaw`.

## Rationale

- Full-text search is available in standard PostgreSQL.
- Failure reasons are short diagnostic text where lexical similarity is useful enough for GA.
- `pgvector` remains a future enhancement for embedding prompts, logs, and remediation notes.

## Evidence

- Migration: `prisma/migrations/20260725_fail_reason_search/migration.sql`
- Helper/API: `src/modules/telemetry/similar-failures.ts`,
  `/api/analytics/similar-failures`
