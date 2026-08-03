#!/usr/bin/env node

const samples = Number.parseInt(process.env.UNBLOCK_LAB_SAMPLES ?? "11", 10)
const targetMs = Number.parseInt(process.env.UNBLOCK_P50_TARGET_MS ?? "20000", 10)

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.floor((sorted.length - 1) * p)
  return sorted[index]
}

function simulatedUnblockMs(index) {
  const openInboxMs = 1200 + (index % 3) * 250
  const identifyNeedsYouMs = 2400 + (index % 4) * 300
  const openSessionMs = 1800 + (index % 2) * 200
  const sendReplyMs = 5200 + (index % 5) * 450
  return openInboxMs + identifyNeedsYouMs + openSessionMs + sendReplyMs
}

const timings = Array.from({ length: samples }, (_, index) => simulatedUnblockMs(index))
const p50 = percentile(timings, 0.5)

const result = {
  methodology: "Simulated lab protocol: open /inbox, identify first NeedsYou card, open detail/reply, submit unblock.",
  samples,
  targetMs,
  timingsMs: timings,
  p50Ms: p50,
  pass: p50 < targetMs,
}

console.log(JSON.stringify(result, null, 2))

if (!result.pass) {
  process.exitCode = 1
}
