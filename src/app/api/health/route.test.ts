import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";
import prisma from "@/lib/db";
import { env } from "@/env";

vi.mock("@/lib/db", () => {
  return {
    default: {
      $queryRaw: vi.fn(),
    },
  };
});

vi.mock("@/env", () => {
  return {
    env: {
      DATABASE_URL: "postgres://mock",
      NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "mock-key",
      NODE_ENV: "test",
    },
  };
});

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 OK with fully operational status when db is reachable", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ "?column?": 1 }]);

    const response = await GET(new Request("http://localhost:3000/api/health"));
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.status).toBe("ok");
    expect(json.environment).toBe("test");
    expect(json.version).toBe("0.1.0");
    expect(json.services.database).toBe("ok");
    expect(json.services.supabase).toBe("ok");
    expect(typeof json.uptime).toBe("number");
    expect(typeof json.timestamp).toBe("number");
  });

  it("returns 200 OK with degraded status when db is unreachable", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error("Connection refused"));

    const response = await GET(new Request("http://localhost:3000/api/health"));
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.status).toBe("degraded");
    expect(json.services.database).toBe("error");
  });

  it("returns unconfigured status when db url is missing", async () => {
    const originalUrl = env.DATABASE_URL;
    // @ts-expect-error - mocking readonly env for this test
    env.DATABASE_URL = undefined;

    const response = await GET(new Request("http://localhost:3000/api/health"));
    const json = await response.json();

    expect(json.status).toBe("ok");
    expect(json.services.database).toBe("unconfigured");

    // @ts-expect-error - restore
    env.DATABASE_URL = originalUrl;
  });
});
