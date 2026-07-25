#!/usr/bin/env node

import { stat } from "node:fs/promises"

const DEFAULT_BUDGET_BYTES = 220 * 1024
const budgetBytes = Number(process.env.INBOX_BUNDLE_BUDGET_BYTES ?? DEFAULT_BUDGET_BYTES)
const candidates = [
  ".next/server/app/inbox/page.js",
  ".next/server/app/inbox/page.mjs",
  ".next/static/chunks/app/inbox/page.js",
]

async function sizeForExistingCandidate() {
  for (const candidate of candidates) {
    try {
      const info = await stat(candidate)
      return { path: candidate, size: info.size }
    } catch {
      // Try the next Next.js artifact path.
    }
  }

  return null
}

async function main() {
  const result = await sizeForExistingCandidate()
  if (!result) {
    console.log(
      "Inbox bundle gate skipped: build artifacts are missing. Run `npm run build` before `npm run inventory:bundle-inbox` for an enforced check.",
    )
    return
  }

  const kib = (result.size / 1024).toFixed(1)
  const budgetKib = (budgetBytes / 1024).toFixed(1)
  console.log(`Inbox route bundle artifact ${result.path}: ${kib} KiB (budget ${budgetKib} KiB).`)

  if (result.size > budgetBytes) {
    throw new Error(`Inbox route bundle artifact exceeds budget: ${result.size} > ${budgetBytes} bytes.`)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
