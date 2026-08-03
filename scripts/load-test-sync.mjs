#!/usr/bin/env node

/**
 * Sync load-test methodology for O11.
 *
 * Target shape:
 * - 5,000 Jules session snapshots
 * - 20 concurrent operator readers
 * - one sync writer running `npm run sync:jules`
 *
 * Safe default:
 * - `node scripts/load-test-sync.mjs` prints the plan and exits.
 * - `node scripts/load-test-sync.mjs --dry-run=false` runs local HTTP readers
 *   against LOAD_TEST_BASE_URL (default http://127.0.0.1:3000).
 */

const args = new Set(process.argv.slice(2));
const dryRun = !args.has("--dry-run=false");
const baseUrl = process.env.LOAD_TEST_BASE_URL || "http://127.0.0.1:3000";
const sessions = Number(process.env.LOAD_TEST_SESSIONS || "5000");
const operators = Number(process.env.LOAD_TEST_OPERATORS || "20");

const plan = {
  sessions,
  operators,
  baseUrl,
  methodology: [
    "Seed or record 5k Jules snapshots into JulesSessionSnapshot.",
    "Run npm run sync:jules in a separate server process.",
    "Start 20 concurrent readers polling /api/inbox/cards and /api/analytics/summary.",
    "Record p50/p95 latency, HTTP error count, and sync cursor lag.",
  ],
};

async function readEndpoint(path) {
  const response = await fetch(`${baseUrl}${path}`, { headers: { Accept: "application/json" } });
  return { path, status: response.status };
}

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, plan }, null, 2));
} else {
  const paths = ["/api/inbox/cards", "/api/analytics/summary"];
  const startedAt = Date.now();
  const results = await Promise.all(
    Array.from({ length: operators }, (_, index) => readEndpoint(paths[index % paths.length])),
  );
  console.log(
    JSON.stringify(
      {
        dryRun: false,
        elapsedMs: Date.now() - startedAt,
        results,
      },
      null,
      2,
    ),
  );
}
