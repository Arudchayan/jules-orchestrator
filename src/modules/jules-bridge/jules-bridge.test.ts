import { describe, expect, it } from "vitest";
import { JulesApiError, JulesClient, getSessionId } from "./index";

describe("jules bridge", () => {
  it("re-exports the Jules API client surface", () => {
    expect(JulesClient).toBeTypeOf("function");
    expect(JulesApiError).toBeTypeOf("function");
    expect(getSessionId({ name: "sessions/session-1", prompt: "", state: "QUEUED", url: "", createTime: "", updateTime: "" })).toBe("session-1");
  });
});
