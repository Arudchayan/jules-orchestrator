#!/usr/bin/env node

import { mkdir, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

const JULES_API_BASE = "https://jules.googleapis.com/v1alpha"
const DEFAULT_OUTPUT = "fixtures/jules/sessions-list.recorded.json"

function usage() {
  return [
    "Usage: JULES_API_KEY=... npm run fixtures:record-jules -- --output fixtures/jules/sessions-list.recorded.json",
    "",
    "Records a Jules sessions list payload for offline contract tests.",
    "",
    "Optional flags:",
    "  --output <path>     Output JSON file (default: fixtures/jules/sessions-list.recorded.json)",
    "  --page-size <n>     Jules list page size (default: 20)",
    "  --help              Show this message",
  ].join("\n")
}

function flagValue(argv, flag, fallback) {
  const index = argv.indexOf(flag)
  if (index === -1) return fallback
  return argv[index + 1] ?? fallback
}

function pageSizeFromArgv(argv) {
  const value = Number(flagValue(argv, "--page-size", "20"))
  if (Number.isInteger(value) && value > 0) return value
  throw new Error("--page-size must be a positive integer")
}

async function fetchSessions(apiKey, pageSize) {
  const params = new URLSearchParams({ pageSize: String(pageSize) })
  const response = await fetch(`${JULES_API_BASE}/sessions?${params}`, {
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
  })

  if (!response.ok) {
    throw new Error(`Jules API ${response.status}: ${await response.text()}`)
  }

  return response.json()
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes("--help")) {
    console.log(usage())
    return
  }

  if (!process.env.JULES_API_KEY) {
    console.log("Skipping Jules fixture recording; missing JULES_API_KEY.")
    console.log("")
    console.log(usage())
    return
  }

  const output = flagValue(argv, "--output", DEFAULT_OUTPUT)
  const pageSize = pageSizeFromArgv(argv)
  const payload = await fetchSessions(process.env.JULES_API_KEY, pageSize)
  const fixture = {
    recordedAt: new Date().toISOString(),
    source: `${JULES_API_BASE}/sessions`,
    payload,
  }

  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify(fixture, null, 2)}\n`)
  console.log(`Recorded Jules sessions fixture to ${output}.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
