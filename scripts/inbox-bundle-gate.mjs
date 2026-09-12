#!/usr/bin/env node

// Inbox client-JS bundle gate (H71).
//
// Measures REAL client chunks for the /inbox route from the RSC
// client-reference manifest emitted by `next build`:
//   .next/server/app/inbox/page_client-reference-manifest.js
// The manifest's `entryJSFiles` maps entrypoints to their chunk lists.
// Budget applies to route-unique bytes (page chunks minus the shared layout
// chunks every route loads); shared/total are reported for context.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const MANIFEST_REL = path.join("server", "app", "inbox", "page_client-reference-manifest.js");
const LAYOUT_ENTRY = "[project]/src/app/layout";
const PAGE_ENTRY = "[project]/src/app/inbox/page";
const DEFAULT_BUDGET_BYTES = 120 * 1024;

function extractEntryJsFiles(source) {
  const marker = '"entryJSFiles":';
  const start = source.indexOf(marker);
  if (start === -1) throw new Error("entryJSFiles not found in client-reference manifest");
  let i = start + marker.length;
  while (source[i] !== "{") {
    if (i >= source.length) throw new Error("malformed entryJSFiles");
    i += 1;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let j = i; j < source.length; j += 1) {
    const ch = source[j];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return JSON.parse(source.slice(i, j + 1));
    }
  }
  throw new Error("unbalanced entryJSFiles object");
}

async function main() {
  const budgetBytes = Number(process.env.INBOX_BUNDLE_BUDGET_BYTES ?? DEFAULT_BUDGET_BYTES);
  let source;
  try {
    source = await readFile(path.join(".next", MANIFEST_REL), "utf8");
  } catch {
    console.log(
      "Inbox bundle gate skipped: build artifacts are missing. Run `npm run build` before `npm run inventory:bundle-inbox` for an enforced check.",
    );
    return;
  }

  const entryJs = extractEntryJsFiles(source);
  const layout = new Set(entryJs[LAYOUT_ENTRY] ?? []);
  const page = entryJs[PAGE_ENTRY] ?? [];
  if (page.length === 0) throw new Error(`No chunk list for ${PAGE_ENTRY} in client-reference manifest`);

  let uniqueBytes = 0;
  let sharedBytes = 0;
  const uniqueFiles = [];
  for (const file of new Set(page)) {
    const { size } = await stat(path.join(".next", file));
    if (layout.has(file)) sharedBytes += size;
    else {
      uniqueBytes += size;
      uniqueFiles.push({ file, size });
    }
  }

  const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;
  console.log(
    `Inbox client JS: unique ${kib(uniqueBytes)} (budget ${kib(budgetBytes)}), ` +
      `shared ${kib(sharedBytes)}, total ${kib(uniqueBytes + sharedBytes)}.`,
  );
  for (const { file, size } of uniqueFiles.sort((a, b) => b.size - a.size)) {
    console.log(`  ${file} ${kib(size)}`);
  }

  if (uniqueBytes > budgetBytes) {
    throw new Error(`Inbox route-unique client JS exceeds budget: ${uniqueBytes} > ${budgetBytes} bytes.`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
