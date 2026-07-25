# Session detail hydration gate

Purpose: prevent React hydration error #418 regressions on the session detail route.

Gate:

1. `src/app/sessions/[id]/page.tsx` keeps browser-only chat input and activity detail components behind `next/dynamic(..., { ssr: false })`.
2. Shared date/time formatters in session detail components use stable locale inputs or client-only rendering.
3. CI/local verification must include:
   - `npm run typecheck`
   - `npm run test:unit -- src/app/sessions/[id]/components/chat-input.test.tsx`

If a future change moves browser-only APIs, localStorage-backed reply templates, clipboard, or activity detail rendering into server-rendered code, add a focused hydration reproduction before shipping.
