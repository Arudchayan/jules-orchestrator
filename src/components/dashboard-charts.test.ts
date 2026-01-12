import { describe, expect, it } from "vitest";

import { buildSessionsOverTimeData } from "@/components/dashboard-charts";
import type { Session } from "@/lib/jules-api";

describe("buildSessionsOverTimeData", () => {
    const baseSession: Session = {
        name: "sessions/1",
        prompt: "Prompt",
        state: "IN_PROGRESS",
        url: "https://example.com/session/1",
        createTime: "2024-05-07T12:00:00Z",
        updateTime: "2024-05-07T12:00:00Z",
    };

    it("builds seven ordered buckets and aggregates totals", () => {
        const now = new Date("2024-05-07T12:00:00Z");
        const sessions: Session[] = [
            { ...baseSession, state: "COMPLETED", createTime: "2024-05-07T12:00:00Z" },
            { ...baseSession, state: "FAILED", createTime: "2024-05-05T12:00:00Z" },
            { ...baseSession, state: "FAILED", createTime: "2024-05-05T15:00:00Z" },
        ];

        const data = buildSessionsOverTimeData(sessions, now);

        expect(data).toHaveLength(7);

        const indexByKey = new Map<string, number>();
        for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            indexByKey.set(date.toDateString(), 6 - i);
        }

        const startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 6);
        expect(data[0].date).toBe(
            startDate.toLocaleDateString("en-US", { weekday: "short" })
        );

        const day7Index = indexByKey.get(new Date("2024-05-07T12:00:00Z").toDateString());
        const day5Index = indexByKey.get(new Date("2024-05-05T12:00:00Z").toDateString());

        expect(day7Index).toBeDefined();
        expect(day5Index).toBeDefined();

        expect(data[day7Index!].sessions).toBe(1);
        expect(data[day7Index!].completed).toBe(1);
        expect(data[day7Index!].failed).toBe(0);

        expect(data[day5Index!].sessions).toBe(2);
        expect(data[day5Index!].completed).toBe(0);
        expect(data[day5Index!].failed).toBe(2);
    });
});
