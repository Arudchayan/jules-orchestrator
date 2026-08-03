import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const CHECKS = [
  {
    file: "README.md",
    pattern: /(?:\*\*)?Runbooks(?:\*\*)?\s+[—-]/i,
    label: "Runbooks as a shipped product bullet",
  },
  {
    file: "README.md",
    pattern: /threshold-based alerts/i,
    label: "threshold-based alerts as a shipped product bullet",
  },
  {
    file: "src",
    pattern: /(?:\*\*)?Runbooks(?:\*\*)?\s+[—-]|threshold-based alerts/i,
    label: "false shipped-feature phrasing",
  },
];

function readText(path) {
  return readFileSync(join(ROOT, path), "utf8");
}

function collectSrcFiles() {
  const out = [];
  const stack = [join(ROOT, "src")];

  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir)) {
      const fullPath = join(dir, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        stack.push(fullPath);
      } else if (/\.(tsx?|mdx?)$/.test(entry)) {
        out.push(fullPath);
      }
    }
  }

  return out;
}

const failures = [];

for (const check of CHECKS) {
  if (check.file === "src") {
    for (const filePath of await collectSrcFiles()) {
      const text = readFileSync(filePath, "utf8");
      if (check.pattern.test(text)) {
        failures.push(`${filePath.replace(`${ROOT}/`, "")}: ${check.label}`);
      }
    }
    continue;
  }

  if (check.pattern.test(readText(check.file))) {
    failures.push(`${check.file}: ${check.label}`);
  }
}

if (failures.length > 0) {
  console.error("False product claims found:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("No false product claims found.");
