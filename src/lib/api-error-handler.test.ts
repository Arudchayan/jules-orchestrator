import { describe, it, expect, vi } from "vitest";
import { withErrorHandler } from "./api-error-handler";
import { NextResponse } from "next/server";
import { ZodError, ZodIssue } from "zod";

describe("withErrorHandler", () => {
  it("returns normal response on success", async () => {
    const handler = vi.fn().mockResolvedValue(NextResponse.json({ ok: true }));
    const wrapped = withErrorHandler(handler);
    const response = await wrapped();
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toEqual({ ok: true });
  });

  it("handles ZodError", async () => {
    const issues: ZodIssue[] = [
      { code: "custom", message: "Bad field", path: ["field"] },
    ];
    const error = new ZodError(issues);
    const handler = vi.fn().mockRejectedValue(error);
    const wrapped = withErrorHandler(handler);
    const response = await wrapped();
    const json = await response.json();
    expect(response.status).toBe(400);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("masks DB errors", async () => {
    const handler = vi.fn().mockRejectedValue(new Error("prisma: invalid query"));
    const wrapped = withErrorHandler(handler);
    const response = await wrapped();
    const json = await response.json();
    expect(response.status).toBe(500);
    expect(json.error.message).toBe("An internal server error occurred");
  });

  it("returns generic 500 for unknown errors", async () => {
    const handler = vi.fn().mockRejectedValue(new Error("Something exploded"));
    const wrapped = withErrorHandler(handler);
    const response = await wrapped();
    const json = await response.json();
    expect(response.status).toBe(500);
    expect(json.error.code).toBe("INTERNAL_SERVER_ERROR");
  });
});
