/**
 * Single JSON snapshot for comparing perf-related stats across commits/machines.
 *
 * Usage:
 *   node scripts/perf-snapshot.mjs                    # fast: meta + .next artifact sizes (no cache)
 *   node scripts/perf-snapshot.mjs --with-bench       # + Vitest benchmarks (~1–2 min)
 *   node scripts/perf-snapshot.mjs --with-ping        # + autocannon /api/ping (needs `npm run build` first)
 *   node scripts/perf-snapshot.mjs --with-unit        # + full unit test run + pass count
 *   node scripts/perf-snapshot.mjs --all --pretty     # bench + ping, indented JSON
 *
 * Env (optional):
 *   PERF_SNAPSHOT_SKIP_PING=1  — same as omitting --with-ping when using --all
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function readArgs(argv) {
  const flags = new Set();
  for (const a of argv) {
    if (a === "--pretty") flags.add("pretty");
    if (a === "--with-bench") flags.add("bench");
    if (a === "--with-ping") flags.add("ping");
    if (a === "--with-unit") flags.add("unit");
    if (a === "--all") flags.add("all");
  }
  if (flags.has("all")) {
    flags.add("bench");
    if (!process.env.PERF_SNAPSHOT_SKIP_PING) flags.add("ping");
  }
  return flags;
}

function git(args) {
  const r = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
  });
  if (r.status !== 0) return null;
  return (r.stdout || "").trim() || null;
}

function readPkgVersion() {
  try {
    const raw = fs.readFileSync(path.join(repoRoot, "package.json"), "utf8");
    const pkg = JSON.parse(raw);
    return pkg.version ?? null;
  } catch {
    return null;
  }
}

async function safeStat(p) {
  try {
    return await fs.promises.stat(p);
  } catch {
    return null;
  }
}

/** Walk files; skip entire directory subtrees when dir name matches ignoredDirs */
async function walkFiles(dirPath, ignoredDirs, out) {
  const st = await safeStat(dirPath);
  if (!st?.isDirectory()) return;
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    if (ent.isDirectory()) {
      if (ignoredDirs.has(ent.name)) continue;
      await walkFiles(full, ignoredDirs, out);
      continue;
    }
    if (!ent.isFile()) continue;
    const s = await safeStat(full);
    if (s) out.push({ filePath: full, size: s.size });
  }
}

async function collectNextStats() {
  const nextDir = path.join(repoRoot, ".next");
  const st = await safeStat(nextDir);
  if (!st?.isDirectory()) {
    return { present: false };
  }

  const ignored = new Set(["cache"]);
  const files = [];
  await walkFiles(nextDir, ignored, files);
  const totalBytes = files.reduce((a, f) => a + f.size, 0);
  const top = [...files]
    .sort((a, b) => b.size - a.size)
    .slice(0, 15)
    .map((f) => ({
      rel: path.relative(repoRoot, f.filePath).replace(/\\/g, "/"),
      bytes: f.size,
    }));

  let buildId = null;
  try {
    buildId = (await fs.promises.readFile(path.join(nextDir, "BUILD_ID"), "utf8")).trim();
  } catch {
    /* optional */
  }

  return {
    present: true,
    buildId,
    fileCount: files.length,
    totalBytesExcludedCache: totalBytes,
    totalMBExcludedCache: Math.round((totalBytes / (1024 * 1024)) * 100) / 100,
    largestFiles: top,
  };
}

function runNpmScript(scriptName) {
  const r = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", scriptName], {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === "win32",
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  return {
    exitCode: r.status ?? 1,
    stdout: r.stdout || "",
    stderr: r.stderr || "",
    combined: `${r.stdout || ""}\n${r.stderr || ""}`,
  };
}

/** Extract "39.98x faster" style lines from Vitest bench output */
function parseBenchSummary(text) {
  const comparisons = [];
  const re = /^\s*([\d.]+)x\s+faster\s+than\s+(.+)$/gim;
  let m;
  while ((m = re.exec(text)) !== null) {
    comparisons.push({ factor: Number(m[1]), baselineLabel: m[2].trim() });
  }

  const hzRows = [];
  const lineRe = /^\s*·\s+(.+?)\s+([\d,]+(?:\.\d+)?)\s+/gm;
  while ((m = lineRe.exec(text)) !== null) {
    const name = m[1].trim();
    const hz = Number(m[2].replace(/,/g, ""));
    if (!Number.isNaN(hz)) hzRows.push({ name, hz });
  }

  return { comparisons, hzRows };
}

function parsePerfPing(text) {
  const out = {};
  const rs = text.match(/Requests\/sec:\s*([\d.]+)/);
  if (rs) out.requestsPerSec = Number(rs[1]);
  for (const line of text.split("\n")) {
    const p = line.match(/Latency\s+(p\d+):\s*([\d.]+)\s*ms/i);
    if (p) out[`latencyMs_${p[1].toLowerCase()}`] = Number(p[2]);
  }
  const err = text.match(/Errors:\s*(\d+)/);
  if (err) out.errors = Number(err[1]);
  const to = text.match(/Timeouts:\s*(\d+)/);
  if (to) out.timeouts = Number(to[1]);
  return out;
}

function parseUnitTestSummary(text) {
  const files = text.match(/Test Files\s+(\d+)\s+passed/);
  const tests = text.match(/Tests\s+(\d+)\s+passed/);
  const dur = text.match(/Duration\s+([\d.]+)s/);
  return {
    testFilesPassed: files ? Number(files[1]) : null,
    testsPassed: tests ? Number(tests[1]) : null,
    durationSeconds: dur ? Number(dur[1]) : null,
  };
}

// eslint-disable-next-line complexity
async function main() {
  const flags = readArgs(process.argv.slice(2));
  const dirty = git(["status", "--porcelain"]);
  const snapshot = {
    schema: "jules-orchestrator/perf-snapshot/1",
    collectedAt: new Date().toISOString(),
    meta: {
      repo: path.basename(repoRoot),
      cwd: repoRoot,
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      packageVersion: readPkgVersion(),
      gitCommit: git(["rev-parse", "HEAD"]),
      gitCommitShort: git(["rev-parse", "--short", "HEAD"]),
      gitBranch: git(["rev-parse", "--abbrev-ref", "HEAD"]),
      gitDirty: Boolean(dirty && dirty.length > 0),
    },
    next: await collectNextStats(),
  };

  if (flags.has("bench")) {
    const run = runNpmScript("test:bench");
    snapshot.bench = {
      exitCode: run.exitCode,
      ...parseBenchSummary(run.combined),
    };
  }

  if (flags.has("ping")) {
    const run = runNpmScript("perf:ping");
    snapshot.apiPing = {
      exitCode: run.exitCode,
      ...parsePerfPing(run.combined),
      note:
        run.exitCode !== 0
          ? "perf:ping failed; check build, DATABASE_URL, and server logs"
          : undefined,
    };
    if (!snapshot.apiPing.requestsPerSec && run.exitCode !== 0) {
      snapshot.apiPing.parseNote = "Could not parse autocannon summary; see raw tail in apiPing.rawTail";
      const lines = run.combined.split("\n").filter(Boolean);
      snapshot.apiPing.rawTail = lines.slice(-25);
    }
  }

  if (flags.has("unit")) {
    const run = runNpmScript("test:unit");
    snapshot.unit = {
      exitCode: run.exitCode,
      ...parseUnitTestSummary(run.combined),
    };
  }

  const json = JSON.stringify(snapshot, null, flags.has("pretty") ? 2 : undefined);
  console.log(json);

  const fail =
    (flags.has("bench") && snapshot.bench?.exitCode !== 0) ||
    (flags.has("ping") && snapshot.apiPing?.exitCode !== 0) ||
    (flags.has("unit") && snapshot.unit?.exitCode !== 0);
  if (fail) process.exitCode = 1;
}

main().catch((e) => {
  console.error(JSON.stringify({ error: String(e?.message || e) }));
  process.exitCode = 1;
});
