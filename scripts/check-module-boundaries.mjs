import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SCOPES = ["src/app/inbox", "src/modules/inbox"];
const FORBIDDEN_IMPORT = "@/lib/store";
const ALLOWED_FILES = new Set([
  // Keep explicit and small. Add a path here only with roadmap reviewer approval.
]);

function collectFiles(dir) {
  const out = [];
  const stack = [join(ROOT, dir)];

  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current)) {
      const fullPath = join(current, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        stack.push(fullPath);
      } else if (/\.(tsx?|jsx?)$/.test(entry)) {
        out.push(fullPath);
      }
    }
  }

  return out;
}

function hasForbiddenStoreImport(source) {
  return /from\s+["']@\/lib\/store(?:\/[^"']*)?["']|import\s*\(\s*["']@\/lib\/store(?:\/[^"']*)?["']\s*\)/.test(
    source,
  );
}

const failures = [];

for (const scope of SCOPES) {
  for (const filePath of collectFiles(scope)) {
    const workspacePath = relative(ROOT, filePath);
    if (ALLOWED_FILES.has(workspacePath)) continue;
    if (hasForbiddenStoreImport(readFileSync(filePath, "utf8"))) {
      failures.push(workspacePath);
    }
  }
}

if (failures.length > 0) {
  console.error("Inbox module boundary violations found:");
  for (const file of failures) {
    console.error(`- ${file} imports ${FORBIDDEN_IMPORT}`);
  }
  process.exit(1);
}

console.log("Inbox module boundaries clean.");
