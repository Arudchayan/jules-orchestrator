import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/db";
import { __resetJulesProbeCacheForTests } from "@/lib/health-check";
import { GET } from "./route";

const envMock = {
  DATABASE_URL: "postgres://mock" as string | undefined,
  JULES_API_KEY: undefined as string | undefined,
  NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "mock-key",
  NODE_ENV: "test" as const,
};

vi.mock("@/lib/db", () => ({
  default: {
    $queryRaw: vi.fn(),
  },
}));

vi.mock("@/env", () => ({
  get env() {
    return envMock;
  },
}));

describe("GET /api/ping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    __resetJulesProbeCacheForTests();
    envMock.DATABASE_URL = "postgres://mock";
    envMock.JULES_API_KEY = undefined;
  });

  it("returns 200 with buildSha and timed checks when healthy", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);

    const response = await GET(new Request("http://localhost:3000/api/ping"));

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(typeof json.buildSha).toBe("string");
    expect(json.db.status).toBe("up");
    expect(typeof json.db.latencyMs).toBe("number");
    expect(json.jules).toEqual({ status: "skipped", latencyMs: null });
    expect(typeof json.timestamp).toBe("number");
  });

  it("returns 503 when the database is down", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error("Connection refused"));

    const response = await GET(new Request("http://localhost:3000/api/ping"));

    expect(response.status).toBe(503);
    const json = await response.json();
    expect(json.ok).toBe(false);
    expect(json.db.status).toBe("down");
  });

  it("returns 503 when Jules is unreachable", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);
    envMock.JULES_API_KEY = "key";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fetch failed")));

    const response = await GET(new Request("http://localhost:3000/api/ping"));

    expect(response.status).toBe(503);
    const json = await response.json();
    expect(json.ok).toBe(false);
    expect(json.jules.status).toBe("unreachable");
  });
});
