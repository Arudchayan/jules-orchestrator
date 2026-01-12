import { describe, expect, it } from "vitest";
import type { Session } from "@/lib/jules-api";
import { buildSessionsOverTimeSeries } from "@/lib/session-aggregation";

const baseDate = new Date(2024, 5, 10, 12);

const createSession = (createTime: Date, state: Session["state"]): Session => ({
    name: "sessions/test",
    prompt: "Test prompt",
    state,
    url: "https://example.com/sessions/test",
    createTime: createTime.toISOString(),
    updateTime: createTime.toISOString(),
});

describe("buildSessionsOverTimeSeries", () => {
    it("aggregates sessions across the last seven days", () => {
        const sessions: Session[] = [
            createSession(new Date(2024, 5, 10, 8), "COMPLETED"),
            createSession(new Date(2024, 5, 10, 15), "FAILED"),
            createSession(new Date(2024, 5, 9, 11), "IN_PROGRESS"),
            createSession(new Date(2024, 5, 7, 9), "COMPLETED"),
        ];

        const result = buildSessionsOverTimeSeries(sessions, { referenceDate: baseDate });

        expect(result).toHaveLength(7);
        expect(result[6]).toMatchObject({ sessions: 2, completed: 1, failed: 1 });
        expect(result[5]).toMatchObject({ sessions: 1, completed: 0, failed: 0 });
        expect(result[3]).toMatchObject({ sessions: 1, completed: 1, failed: 0 });
    });

    it("ignores sessions outside the window", () => {
        const sessions: Session[] = [
            createSession(new Date(2024, 5, 3, 10), "COMPLETED"),
            createSession(new Date(2024, 5, 10, 10), "FAILED"),
        ];

        const result = buildSessionsOverTimeSeries(sessions, { referenceDate: baseDate });

        expect(result[6]).toMatchObject({ sessions: 1, completed: 0, failed: 1 });
        expect(result[0]).toMatchObject({ sessions: 0, completed: 0, failed: 0 });
    });
});
