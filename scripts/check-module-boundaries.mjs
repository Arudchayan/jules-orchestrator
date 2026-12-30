import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const SOURCE_EXTENSIONS = /\.(?:tsx?|jsx?|mjs|cjs|mts|cts)$/;

// Keep explicit and small. Add a path here only with roadmap reviewer approval.
const GLOBAL_ALLOWED_FILES = new Set([]);

const RULES = [
  {
    name: "Inbox",
    scopes: ["src/app/inbox", "src/modules/inbox"],
    forbidden: "@/lib/store",
    target: "src/lib/store",
    allowedFiles: new Set(),
    allowedDirs: [],
  },
  {
    // ADR-003: src/modules/jules-bridge is the only vendor-coupled module.
    // Everything else must import Jules types/client through the bridge facade.
    name: "Jules bridge seam",
    scopes: ["src"],
    forbidden: "@/lib/jules-api",
    target: "src/lib/jules-api",
    allowedFiles: new Set(["src/lib/jules-api.test.ts"]),
    allowedDirs: ["src/modules/jules-bridge"],
  },
];

const SPECIFIER_PATTERN =
  /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|\b(?:vi|jest)\.(?:do)?mock\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;

function toPosix(value) {
  return value.split(sep).join("/");
}

function stripModuleExtension(value) {
  return value.replace(/\.(?:tsx?|jsx?|mjs|cjs|mts|cts)$/, "");
}

function collectFiles(root, dir) {
  const out = [];
  const scopeRoot = join(root, dir);
  if (!existsSync(scopeRoot)) return out;
  const stack = [scopeRoot];

  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current)) {
      const fullPath = join(current, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        stack.push(fullPath);
      } else if (SOURCE_EXTENSIONS.test(entry)) {
        out.push(fullPath);
      }
    }
  }

  return out;
}

function extractSpecifiers(source) {
  const specifiers = [];
  SPECIFIER_PATTERN.lastIndex = 0;
  let match;
  while ((match = SPECIFIER_PATTERN.exec(source)) !== null) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

function resolveSpecifier(root, filePath, specifier) {
  if (specifier.startsWith("@/")) {
    return stripModuleExtension(`src/${specifier.slice(2)}`);
  }
  if (!specifier.startsWith(".")) return null;

  const workspaceFile = toPosix(relative(root, filePath));
  const resolved = resolve(root, dirname(workspaceFile), specifier);
  return stripModuleExtension(toPosix(relative(root, resolved)));
}

function matchesTarget(resolved, target) {
  return resolved === target || resolved.startsWith(`${target}/`);
}

function isAllowed(rule, workspacePath) {
  if (GLOBAL_ALLOWED_FILES.has(workspacePath)) return true;
  if (rule.allowedFiles.has(workspacePath)) return true;
  return rule.allowedDirs.some(
    (dir) => workspacePath === dir || workspacePath.startsWith(`${dir}/`),
  );
}

export function findBoundaryViolations(root = ROOT) {
  const failures = [];

  for (const rule of RULES) {
    for (const scope of rule.scopes) {
      for (const filePath of collectFiles(root, scope)) {
        const workspacePath = toPosix(relative(root, filePath));
        if (isAllowed(rule, workspacePath)) continue;

        const source = readFileSync(filePath, "utf8");
        for (const specifier of extractSpecifiers(source)) {
          const target = resolveSpecifier(root, filePath, specifier);
          if (target && matchesTarget(target, rule.target)) {
            failures.push(`${workspacePath} imports ${rule.forbidden} (${rule.name})`);
            break;
          }
        }
      }
    }
  }

  return failures;
}

export function runCli(root = ROOT) {
  const failures = findBoundaryViolations(root);
  if (failures.length > 0) {
    console.error("Module boundary violations found:");
    for (const failure of failures) {
      console.error(`- ${failure}`);
    }
    process.exitCode = 1;
    return failures;
  }

  console.log("Module boundaries clean.");
  return failures;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  runCli();
}
