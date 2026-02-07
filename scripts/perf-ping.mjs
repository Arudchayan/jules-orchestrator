import { spawn, spawnSync } from "node:child_process";
import net from "node:net";
import path from "node:path";

function nextCliPath() {
  return path.resolve("node_modules/next/dist/bin/next");
}

async function findFreePort(preferredPort) {
  for (let port = preferredPort; port < preferredPort + 20; port++) {
    // eslint-disable-next-line no-await-in-loop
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

async function waitForReady(url, timeoutMs = 30_000) {
  const start = Date.now();
  // eslint-disable-next-line no-constant-condition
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

function stopProcessTree(proc) {
  if (!proc?.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(proc.pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  proc.kill("SIGTERM");
}

const PORT = await findFreePort(Number(process.env.PERF_PORT || 3005));
const BASE_URL = `http://localhost:${PORT}`;
const PING_URL = `${BASE_URL}/api/ping`;

const server = spawn(process.execPath, [nextCliPath(), "start", "-p", String(PORT)], {
  stdio: "inherit",
  env: { ...process.env, PORT: String(PORT) },
});

try {
  await Promise.race([
    waitForReady(PING_URL),
    new Promise((_, reject) => {
      server.once("exit", (code) => reject(new Error(`Server exited before ready (code ${code})`)));
      server.once("error", reject);
    }),
  ]);

  const { default: autocannon } = await import("autocannon");
  const result = await autocannon({
    url: PING_URL,
    connections: Number(process.env.PERF_CONNECTIONS || 50),
    duration: Number(process.env.PERF_DURATION || 10),
    pipelining: Number(process.env.PERF_PIPELINING || 1),
  });

  // Keep output concise but useful.
  // https://github.com/mcollina/autocannon#results
  console.log("\nAPI PERF: /api/ping");
  console.log(`URL: ${PING_URL}`);
  console.log(`Requests/sec: ${result.requests.average.toFixed(1)}`);
  console.log(`Latency p50:  ${result.latency.p50} ms`);
  console.log(`Latency p90:  ${result.latency.p90} ms`);
  console.log(`Latency p99:  ${result.latency.p99} ms`);
  console.log(`Errors:       ${result.errors}`);
  console.log(`Timeouts:     ${result.timeouts}`);
} finally {
  stopProcessTree(server);
}
