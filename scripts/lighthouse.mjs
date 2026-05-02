import { spawn, spawnSync } from "node:child_process";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

function nextCliPath() {
  return path.resolve("node_modules/next/dist/bin/next");
}

function lighthouseCliPath() {
  return path.resolve("node_modules/lighthouse/cli/index.js");
}

async function findFreePort(preferredPort) {
  for (let port = preferredPort; port < preferredPort + 20; port++) {
     
    const ok = await new Promise((resolve) => {
      const server = net
        .createServer()
        .once("error", () => resolve(false))
        .once("listening", () => server.close(() => resolve(true)))
        .listen(port);
    });
    if (ok) return port;
  }
  throw new Error(`No free port found in range: ${preferredPort}-${preferredPort + 19}`);
}

function stopProcessTree(proc) {
  if (!proc?.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(proc.pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  proc.kill("SIGTERM");
}

async function waitForReady(url, timeoutMs = 30_000) {
  const start = Date.now();
   
  while (true) {
    try {
      const res = await fetch(url, { redirect: "error" });
      if (res.ok) return;
    } catch {
      // ignore
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Server did not become ready within ${timeoutMs}ms: ${url}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

const PORT = await findFreePort(Number(process.env.LH_PORT || 3006));
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve("output/lighthouse");
const TMP_DIR = path.join(OUT_DIR, "tmp");
const PAGES = ["/", "/settings", "/workflows", "/integrations", "/sessions"];
const BUDGETS_PATH = path.resolve(process.env.LH_BUDGETS || "perf.budgets.json");

await mkdir(TMP_DIR, { recursive: true });

// Help Lighthouse on Windows where cleanup of the default OS temp dir can fail (EPERM).
process.env.TEMP = TMP_DIR;
process.env.TMP = TMP_DIR;
process.env.TMPDIR = TMP_DIR;

const server = spawn(process.execPath, [nextCliPath(), "start", "-p", String(PORT)], {
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: String(PORT),
    // Avoid Auth.js "UntrustedHost" in local perf runs.
    AUTH_TRUST_HOST: "true",
    AUTH_URL: BASE_URL,
    // Use the explicit local bypass path (guarded to localhost in middleware).
    E2E_BYPASS_AUTH: "true",
  },
});


function loadBudgets() {
  try {
    return JSON.parse(fs.readFileSync(BUDGETS_PATH, "utf8"));
  } catch {
    return null;
  }
}

function getAuditValue(audits, id) {
  return audits?.[id]?.numericValue ?? null;
}

function validateBudgets(row, budget) {
  if (!budget) return [];
  const failures = [];
  if (row.performance < budget.performance) failures.push(`performance ${row.performance} < ${budget.performance}`);
  if (row.accessibility < budget.accessibility) failures.push(`accessibility ${row.accessibility} < ${budget.accessibility}`);
  if (row.bestPractices < budget.bestPractices) failures.push(`bestPractices ${row.bestPractices} < ${budget.bestPractices}`);
  if (row.seo < budget.seo) failures.push(`seo ${row.seo} < ${budget.seo}`);
  if (row.lcpMs != null && budget.lcpMs != null && row.lcpMs > budget.lcpMs) failures.push(`lcpMs ${Math.round(row.lcpMs)} > ${budget.lcpMs}`);
  if (row.cls != null && budget.cls != null && row.cls > budget.cls) failures.push(`cls ${row.cls.toFixed(3)} > ${budget.cls}`);
  if (row.tbtMs != null && budget.tbtMs != null && row.tbtMs > budget.tbtMs) failures.push(`tbtMs ${Math.round(row.tbtMs)} > ${budget.tbtMs}`);
  return failures;
}

function runLighthouse({ url, preset, outFile }) {
  const args = [
    url,
    "--output",
    "json",
    "--quiet",
    "--chrome-flags=--headless --no-sandbox --disable-gpu",
  ];
  if (process.env.CHROME_PATH) args.push("--chrome-path", process.env.CHROME_PATH);
  if (preset) args.push(`--preset=${preset}`);
  args.push("--output-path", outFile);

  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [lighthouseCliPath(), ...args], {
      stdio: "inherit",
    });
    proc.on("exit", (code) => {
      if (code === 0) resolve(undefined);
      else reject(new Error(`lighthouse failed with exit code ${code}`));
    });
    proc.on("error", reject);
  });
}

try {
  await Promise.race([
    waitForReady(`${BASE_URL}/api/ping`),
    new Promise((_, reject) => {
      server.once("exit", (code) => reject(new Error(`Server exited before ready (code ${code})`)));
      server.once("error", reject);
    }),
  ]);

  const results = [];
  const budgets = loadBudgets();
  const budgetFailures = [];

  for (const pagePath of PAGES) {
    const url = `${BASE_URL}${pagePath}`;
    for (const preset of ["desktop", ""]) {
      const presetLabel = preset ? preset : "mobile";
      const outFile = path.join(
        OUT_DIR,
        `${pagePath === "/" ? "root" : pagePath.slice(1)}.${presetLabel}.json`
      );

      await runLighthouse({ url, preset: preset || undefined, outFile });
      const json = JSON.parse(await readFile(outFile, "utf8"));

      const categories = json.categories || {};
      const audits = json.audits || {};
      const row = {
        url,
        preset: presetLabel,
        performance: Math.round((categories.performance?.score ?? 0) * 100),
        accessibility: Math.round((categories.accessibility?.score ?? 0) * 100),
        bestPractices: Math.round((categories["best-practices"]?.score ?? 0) * 100),
        seo: Math.round((categories.seo?.score ?? 0) * 100),
        lcpMs: getAuditValue(audits, "largest-contentful-paint"),
        cls: getAuditValue(audits, "cumulative-layout-shift"),
        tbtMs: getAuditValue(audits, "total-blocking-time"),
      };

      const lane = presetLabel === "desktop" ? "desktop" : "mobile";
      const failures = validateBudgets(row, budgets?.lighthouse?.[lane]);
      if (failures.length > 0) {
        budgetFailures.push({ ...row, failures });
      }

      results.push(row);
    }
  }

  const summaryPath = path.join(OUT_DIR, "summary.json");
  await writeFile(summaryPath, JSON.stringify({ baseUrl: BASE_URL, budgetsPath: BUDGETS_PATH, results, budgetFailures }, null, 2));

  console.log("\nLIGHTHOUSE SUMMARY (scores /100):");
  for (const r of results) {
    console.log(
      `${r.preset.padEnd(7)} ${r.url} | perf ${r.performance} | a11y ${r.accessibility} | bp ${r.bestPractices} | seo ${r.seo} | lcp ${Math.round(r.lcpMs ?? 0)}ms | cls ${(r.cls ?? 0).toFixed(3)} | tbt ${Math.round(r.tbtMs ?? 0)}ms`
    );
  }

  if (budgetFailures.length > 0) {
    console.error("\nLighthouse budget failures:");
    for (const f of budgetFailures) {
      console.error(`- ${f.preset} ${f.url}: ${f.failures.join(", ")}`);
    }
    process.exitCode = 1;
  }
} finally {
  stopProcessTree(server);
}
