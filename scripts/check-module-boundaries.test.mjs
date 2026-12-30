import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { findBoundaryViolations } from "./check-module-boundaries.mjs";

const scriptPath = resolve(process.cwd(), "scripts/check-module-boundaries.mjs");

function createRoot(files) {
  const root = mkdtempSync(join(tmpdir(), "jules-boundaries-"));
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

describe("check-module-boundaries", () => {
  it("detects alias, relative, dynamic, type-query, and mock bypasses", () => {
    const root = createRoot({
      "src/lib/jules-api.ts": "export type Session = { id: string };",
      "src/lib/store.ts": "export type State = { id: string };",
      "src/modules/jules-bridge/index.ts": 'export * from "@/lib/jules-api";',
      "src/app/inbox/bad-alias.ts": 'import { x } from "@/lib/store";',
      "src/modules/inbox/bad-relative.ts": 'import { x } from "../../lib/store";',
      "src/modules/inbox/bad-dynamic.ts": 'const x = import("@/lib/store");',
      "src/modules/inbox/bad-mock.ts": 'vi.mock("../../lib/store");',
      "src/lib/bad-jules.ts": 'import type { Session } from "./jules-api";',
      "src/lib/workflow-engine/bad-jules-relative.ts":
        'import { getJulesClient } from "../jules-api";',
      "src/lib/workflow-engine/bad-jules-dynamic.ts":
        'const x = import("../jules-api");',
      "src/lib/workflow-engine/bad-jules-query.ts":
        'type Client = import("../jules-api").JulesClient;',
      "src/lib/workflow-engine/bad-jules-mock.test.ts":
        'vi.mock("../jules-api", () => ({}));',
      "src/lib/lookalike.ts": 'import { x } from "./storefront";',
    });

    try {
      const failures = findBoundaryViolations(root);
      expect(failures).toHaveLength(9);
      expect(failures.join("\n")).toContain("src/app/inbox/bad-alias.ts");
      expect(failures.join("\n")).toContain("src/modules/inbox/bad-relative.ts");
      expect(failures.join("\n")).toContain("src/modules/inbox/bad-dynamic.ts");
      expect(failures.join("\n")).toContain("src/modules/inbox/bad-mock.ts");
      expect(failures.join("\n")).toContain("src/lib/bad-jules.ts");
      expect(failures.join("\n")).toContain("src/lib/workflow-engine/bad-jules-relative.ts");
      expect(failures.join("\n")).toContain("src/lib/workflow-engine/bad-jules-dynamic.ts");
      expect(failures.join("\n")).toContain("src/lib/workflow-engine/bad-jules-query.ts");
      expect(failures.join("\n")).toContain("src/lib/workflow-engine/bad-jules-mock.test.ts");
      expect(failures.join("\n")).not.toContain("lookalike.ts");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("allows the bridge facade, the jules-api test exception, and out-of-scope imports", () => {
    const root = createRoot({
      "src/lib/jules-api.ts": "export type Session = { id: string };",
      "src/lib/store.ts": "export type State = { id: string };",
      "src/modules/jules-bridge/index.ts": 'export * from "@/lib/jules-api";',
      "src/modules/jules-bridge/internal.ts": 'import { x } from "@/lib/jules-api";',
      "src/lib/jules-api.test.ts": 'import { x } from "./jules-api";',
      "src/app/workflows/ok.ts": 'import { x } from "@/lib/store";',
      "src/app/inbox/ok.ts": 'import { x } from "@/modules/jules-bridge";',
    });

    try {
      expect(findBoundaryViolations(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("exits 1 on violations and 0 with the clean message", () => {
    const badRoot = createRoot({
      "src/lib/store.ts": "export type State = { id: string };",
      "src/app/inbox/bad.ts": 'import { x } from "@/lib/store";',
    });
    const cleanRoot = createRoot({
      "src/lib/store.ts": "export type State = { id: string };",
      "src/app/inbox/ok.ts": "export const ok = true;",
    });

    try {
      const bad = spawnSync(process.execPath, [scriptPath], {
        cwd: badRoot,
        encoding: "utf8",
      });
      expect(bad.status).toBe(1);
      expect(bad.stderr).toContain("Module boundary violations found");

      const clean = spawnSync(process.execPath, [scriptPath], {
        cwd: cleanRoot,
        encoding: "utf8",
      });
      expect(clean.status).toBe(0);
      expect(clean.stdout).toContain("Module boundaries clean.");
    } finally {
      rmSync(badRoot, { recursive: true, force: true });
      rmSync(cleanRoot, { recursive: true, force: true });
    }
  });
});
