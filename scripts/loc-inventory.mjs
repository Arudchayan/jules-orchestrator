/**
 * Line-count inventory for src/ (Windows-safe: uses fs APIs, no glob wildcard issues with [] paths).
 * Usage: npm run inventory:loc
 *        npm run inventory:loc -- --json > loc-report.json
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");

const EXTS = new Set([".ts", ".tsx", ".mts", ".cts"]);

async function* walk(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "node_modules" || ent.name === ".next") continue;
      yield* walk(full);
      continue;
    }
    if (!ent.isFile()) continue;
    if (!EXTS.has(path.extname(ent.name))) continue;
    yield full;
  }
}

async function countLines(filePath) {
  const buf = await fs.readFile(filePath, "utf8");
  if (!buf) return 0;
  let n = 1;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === "\n") n++;
  }
  return n;
}

async function main() {
  const json = process.argv.includes("--json");
  const rows = [];
  for await (const filePath of walk(srcRoot)) {
    const lines = await countLines(filePath);
    rows.push({
      lines,
      path: path.relative(root, filePath).replace(/\\/g, "/"),
    });
  }
  rows.sort((a, b) => b.lines - a.lines);

  const summary = {
    schema: "jules-orchestrator/loc-inventory/1",
    generatedAt: new Date().toISOString(),
    root: "src",
    fileCount: rows.length,
    totalLines: rows.reduce((s, r) => s + r.lines, 0),
    topByLines: rows.slice(0, 40),
    over500Lines: rows.filter((r) => r.lines >= 500).length,
    over800Lines: rows.filter((r) => r.lines >= 800).length,
  };

  if (json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log(`src/: ${summary.fileCount} files, ${summary.totalLines} lines`);
  console.log(`>=500 lines: ${summary.over500Lines} files | >=800: ${summary.over800Lines}`);
  console.log("\nTop 25 by lines:");
  for (const r of rows.slice(0, 25)) {
    console.log(`${String(r.lines).padStart(5)}  ${r.path}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
