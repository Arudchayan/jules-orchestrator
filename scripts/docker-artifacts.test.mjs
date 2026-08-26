import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (file) => readFileSync(join(root, file), "utf8");

describe("docker-compose.yml", () => {
  const compose = read("docker-compose.yml");

  it("defines a postgres service with a readiness healthcheck", () => {
    expect(compose).toContain("postgres:16-alpine");
    expect(compose).toContain("pg_isready");
    expect(compose).toMatch(/healthcheck:/);
  });

  it("exposes the app on port 3000 and waits for a healthy database", () => {
    expect(compose).toContain('"3000:3000"');
    expect(compose).toMatch(/condition:\s*service_healthy/);
  });

  it("points DATABASE_URL at the compose postgres service", () => {
    expect(compose).toContain("DATABASE_URL: postgresql://jules:jules@db:5432/jules");
  });

  it("runs locally with auth bypass and requires the setup-generated encryption key", () => {
    expect(compose).toContain('E2E_BYPASS_AUTH: "true"');
    expect(compose).toContain('ALLOW_INSECURE_AUTH_BYPASS: "true"');
    expect(compose).toMatch(/INTEGRATION_CONFIG_ENCRYPTION_KEY:\s*\$\{/);
  });

  it("documents that the stack is local-development only", () => {
    expect(compose).toMatch(/LOCAL DEVELOPMENT ONLY/i);
  });

  it("pushes the prisma schema before starting the server", () => {
    expect(compose).toContain("prisma db push");
  });
});

describe("Dockerfile", () => {
  const dockerfile = read("Dockerfile");

  it("builds on node 20 with a clean dependency install", () => {
    expect(dockerfile).toContain("node:20-alpine");
    expect(dockerfile).toContain("npm ci");
    expect(dockerfile).toMatch(/next build/);
  });

  it("starts the production server on port 3000 as a non-root user", () => {
    expect(dockerfile).toContain("EXPOSE 3000");
    expect(dockerfile).toContain("USER nextjs");
    expect(dockerfile).toContain("npm");
    expect(dockerfile).toContain("start");
  });
});

describe(".dockerignore", () => {
  it("keeps secrets and local state out of the image", () => {
    const ignore = read(".dockerignore");
    expect(ignore).toContain("node_modules");
    expect(ignore).toContain(".env");
    expect(ignore).toContain(".next");
  });
});
