import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/db";
import {
  __resetJulesProbeCacheForTests,
  probeDatabaseDetailed,
  probeJules,
  probePing,
} from "./health-check";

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

function stubFetch(
  impl: (url: string, init?: RequestInit) => Promise<{ text: () => Promise<string> }>,
) {
  return impl as unknown as typeof fetch;
}

describe("probeDatabaseDetailed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.DATABASE_URL = "postgres://mock";
  });

  it("reports up with SELECT 1 latency when reachable", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);

    const check = await probeDatabaseDetailed();

    expect(check.status).toBe("up");
    expect(typeof check.latencyMs).toBe("number");
    expect(check.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("reports down when SELECT 1 fails", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error("Connection refused"));

    const check = await probeDatabaseDetailed();

    expect(check.status).toBe("down");
    expect(typeof check.latencyMs).toBe("number");
  });

  it("reports unconfigured without touching the database", async () => {
    envMock.DATABASE_URL = undefined;

    const check = await probeDatabaseDetailed();

    expect(check).toEqual({ status: "unconfigured", latencyMs: null });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe("probeJules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetJulesProbeCacheForTests();
    envMock.JULES_API_KEY = undefined;
  });

  it("is skipped without a Jules API key and never fetches", async () => {
    const fetchImpl = vi.fn();

    const check = await probeJules(stubFetch(fetchImpl));

    expect(check).toEqual({ status: "skipped", latencyMs: null });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("is reachable when the API answers (even with a 4xx body)", async () => {
    envMock.JULES_API_KEY = "key";
    const fetchImpl = vi.fn().mockResolvedValue({ text: async () => "forbidden" });

    const check = await probeJules(stubFetch(fetchImpl));

    expect(check.status).toBe("reachable");
    expect(typeof check.latencyMs).toBe("number");
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("jules.googleapis.com");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("key");
  });

  it("is unreachable on network failure", async () => {
    envMock.JULES_API_KEY = "key";
    const fetchImpl = vi.fn().mockRejectedValue(new Error("fetch failed"));

    const check = await probeJules(stubFetch(fetchImpl));

    expect(check.status).toBe("unreachable");
    expect(typeof check.latencyMs).toBe("number");
  });

  it("caches the probe so ping storms do not hammer the API", async () => {
    envMock.JULES_API_KEY = "key";
    const flaky = vi
      .fn()
      .mockResolvedValueOnce({ text: async () => "{}" })
      .mockRejectedValue(new Error("fetch failed"));

    const first = await probeJules(stubFetch(flaky));
    const second = await probeJules(stubFetch(flaky));

    expect(first.status).toBe("reachable");
    expect(second).toEqual(first);
    expect(flaky).toHaveBeenCalledTimes(1);
  });
});

describe("probePing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetJulesProbeCacheForTests();
    envMock.DATABASE_URL = "postgres://mock";
    envMock.JULES_API_KEY = undefined;
  });

  it("is ok when the db is up and Jules is skipped", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);
    const fetchImpl = vi.fn();

    const probe = await probePing(stubFetch(fetchImpl));

    expect(probe.ok).toBe(true);
    expect(typeof probe.buildSha).toBe("string");
    expect(probe.db.status).toBe("up");
    expect(probe.jules).toEqual({ status: "skipped", latencyMs: null });
    expect(typeof probe.timestamp).toBe("number");
  });

  it("is not ok when the db is down", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error("down"));

    const probe = await probePing(stubFetch(vi.fn()));

    expect(probe.ok).toBe(false);
    expect(probe.db.status).toBe("down");
  });

  it("is not ok when Jules is unreachable", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);
    envMock.JULES_API_KEY = "key";
    const fetchImpl = vi.fn().mockRejectedValue(new Error("fetch failed"));

    const probe = await probePing(stubFetch(fetchImpl));

    expect(probe.ok).toBe(false);
    expect(probe.jules.status).toBe("unreachable");
  });
});
