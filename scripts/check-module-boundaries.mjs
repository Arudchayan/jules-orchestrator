import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();

// Keep explicit and small. Add a path here only with roadmap reviewer approval.
const GLOBAL_ALLOWED_FILES = new Set([]);

/**
 * Each rule forbids one import specifier inside its scopes, except for files
 * listed in `allowedFiles` or anywhere under `allowedDirs`.
 */
const RULES = [
  {
    name: "Inbox",
    scopes: ["src/app/inbox", "src/modules/inbox"],
    forbidden: "@/lib/store",
    pattern:
      /from\s+["']@\/lib\/store(?:\/[^"']*)?["']|import\s*\(\s*["']@\/lib\/store(?:\/[^"']*)?["']\s*\)/,
    allowedFiles: new Set(),
    allowedDirs: [],
  },
  {
    // ADR-003: src/modules/jules-bridge is the only vendor-coupled module.
    // Everything else must import Jules types/client through the bridge facade.
    name: "Jules bridge seam",
    scopes: ["src"],
    forbidden: "@/lib/jules-api",
    pattern:
      /from\s+["']@\/lib\/jules-api(?:\/[^"']*)?["']|import\s*\(\s*["']@\/lib\/jules-api(?:\/[^"']*)?["']\s*\)/,
    allowedFiles: new Set(["src/lib/jules-api.test.ts"]),
    allowedDirs: [join("src", "modules", "jules-bridge")],
  },
];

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

const failures = [];

for (const rule of RULES) {
  for (const scope of rule.scopes) {
    for (const filePath of collectFiles(scope)) {
      const workspacePath = relative(ROOT, filePath);
      if (GLOBAL_ALLOWED_FILES.has(workspacePath)) continue;
      if (rule.allowedFiles.has(workspacePath)) continue;
      if (rule.allowedDirs.some((dir) => filePath.startsWith(join(ROOT, dir)))) continue;
      if (rule.pattern.test(readFileSync(filePath, "utf8"))) {
        failures.push(`${workspacePath} imports ${rule.forbidden} (${rule.name})`);
      }
    }
  }
}

if (failures.length > 0) {
  console.error("Module boundary violations found:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Module boundaries clean.");
