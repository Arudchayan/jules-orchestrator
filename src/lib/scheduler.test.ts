import { describe, it, expect } from "vitest";
import { parseCronExpression, getNextRun, getLastRun, getNextRuns } from "./scheduler";

describe("parseCronExpression", () => {
    it("should parse a simple cron expression", () => {
        const result = parseCronExpression("0 9 * * *");
        expect(result).not.toBeNull();
        expect(result!.minutes.has(0)).toBe(true);
        expect(result!.hours.has(9)).toBe(true);
        expect(result!.days.size).toBe(31);
        expect(result!.months.size).toBe(12);
        expect(result!.weekdays.size).toBe(7);
    });

    it("should parse ranges", () => {
        const result = parseCronExpression("0-30 9-17 * * *");
        expect(result).not.toBeNull();
        expect(result!.minutes.size).toBe(31); // 0-30 inclusive
        expect(result!.hours.size).toBe(9); // 9-17 inclusive
    });

    it("should parse step values", () => {
        const result = parseCronExpression("*/15 * * * *");
        expect(result).not.toBeNull();
        expect(result!.minutes.has(0)).toBe(true);
        expect(result!.minutes.has(15)).toBe(true);
        expect(result!.minutes.has(30)).toBe(true);
        expect(result!.minutes.has(45)).toBe(true);
        expect(result!.minutes.size).toBe(4);
    });

    it("should parse comma-separated values", () => {
        const result = parseCronExpression("0,30 9,12,18 * * *");
        expect(result).not.toBeNull();
        expect(result!.minutes.size).toBe(2);
        expect(result!.minutes.has(0)).toBe(true);
        expect(result!.minutes.has(30)).toBe(true);
        expect(result!.hours.size).toBe(3);
    });

    it("should parse weekday-specific schedules", () => {
        const result = parseCronExpression("0 9 * * 1-5");
        expect(result).not.toBeNull();
        expect(result!.weekdays.size).toBe(5); // Mon-Fri
        expect(result!.weekdays.has(0)).toBe(false); // Sunday
        expect(result!.weekdays.has(6)).toBe(false); // Saturday
    });

    it("should return null for invalid expressions", () => {
        expect(parseCronExpression("invalid")).toBeNull();
        expect(parseCronExpression("* * *")).toBeNull(); // Too few fields
        expect(parseCronExpression("* * * * * *")).toBeNull(); // Too many fields
        expect(parseCronExpression("")).toBeNull();
    });

    it("should handle edge cases in ranges", () => {
        const result = parseCronExpression("0-59 0-23 1-31 1-12 0-6");
        expect(result).not.toBeNull();
        expect(result!.minutes.size).toBe(60);
        expect(result!.hours.size).toBe(24);
        expect(result!.days.size).toBe(31);
        expect(result!.months.size).toBe(12);
        expect(result!.weekdays.size).toBe(7);
    });
});

describe("getNextRun", () => {
    it("should find the next run time", () => {
        // Create a date at 8:30 local time
        const from = new Date();
        from.setHours(8, 30, 0, 0);
        
        const nextRun = getNextRun("0 9 * * *", from);
        expect(nextRun).not.toBeUndefined();
        const next = new Date(nextRun!);
        expect(next.getHours()).toBe(9);
        expect(next.getMinutes()).toBe(0);
    });

    it("should skip to the next occurrence if current minute matches", () => {
        // Create a date at exactly 9:00 local time
        const from = new Date();
        from.setHours(9, 0, 0, 0);
        
        const nextRun = getNextRun("0 9 * * *", from);
        expect(nextRun).not.toBeUndefined();
        const next = new Date(nextRun!);
        // Should be the next day since we're at 9:00 exactly
        expect(next.getTime()).toBeGreaterThan(from.getTime());
    });

    it("should handle every-minute schedules", () => {
        const from = new Date();
        from.setSeconds(0, 0);
        
        const nextRun = getNextRun("* * * * *", from);
        expect(nextRun).not.toBeUndefined();
        const next = new Date(nextRun!);
        expect(next.getTime() - from.getTime()).toBe(60000); // 1 minute later
    });

    it("should return undefined for invalid cron", () => {
        const from = new Date();
        expect(getNextRun("invalid", from)).toBeUndefined();
    });
});

describe("getLastRun", () => {
    it("should find the last run time", () => {
        // Create a date at 10:30 local time
        const from = new Date();
        from.setHours(10, 30, 0, 0);
        
        const lastRun = getLastRun("0 9 * * *", from);
        expect(lastRun).not.toBeUndefined();
        const last = new Date(lastRun!);
        expect(last.getHours()).toBe(9);
        expect(last.getMinutes()).toBe(0);
        expect(last.getTime()).toBeLessThan(from.getTime());
    });

    it("should handle every-minute schedules", () => {
        const from = new Date();
        from.setSeconds(0, 0);
        
        const lastRun = getLastRun("* * * * *", from);
        expect(lastRun).not.toBeUndefined();
        const last = new Date(lastRun!);
        expect(from.getTime() - last.getTime()).toBe(60000); // 1 minute before
    });

    it("should return undefined for invalid cron", () => {
        const from = new Date();
        expect(getLastRun("invalid", from)).toBeUndefined();
    });
});

describe("getNextRuns", () => {
    it("should return the next N runs", () => {
        const from = new Date("2023-10-27T10:00:00Z");
        const runs = getNextRuns("0 9 * * *", 3, from);
        expect(runs).toHaveLength(3);

        // 1. Next day at 9 AM (Oct 28)
        expect(new Date(runs[0]).toISOString()).toBe("2023-10-28T09:00:00.000Z");
        // 2. Next day at 9 AM (Oct 29)
        expect(new Date(runs[1]).toISOString()).toBe("2023-10-29T09:00:00.000Z");
        // 3. Next day at 9 AM (Oct 30)
        expect(new Date(runs[2]).toISOString()).toBe("2023-10-30T09:00:00.000Z");
    });

    it("should handle every-minute schedules correctly", () => {
        const from = new Date("2023-10-27T10:00:00Z");
        const runs = getNextRuns("* * * * *", 3, from);
        expect(runs).toHaveLength(3);

        expect(new Date(runs[0]).toISOString()).toBe("2023-10-27T10:01:00.000Z");
        expect(new Date(runs[1]).toISOString()).toBe("2023-10-27T10:02:00.000Z");
        expect(new Date(runs[2]).toISOString()).toBe("2023-10-27T10:03:00.000Z");
    });

    it("should handle count argument", () => {
        const from = new Date();
        const runs = getNextRuns("* * * * *", 1, from);
        expect(runs).toHaveLength(1);
    });

    it("should return empty array for invalid cron", () => {
        const runs = getNextRuns("invalid", 5);
        expect(runs).toEqual([]);
    });

    it("should return empty array if no runs found within a year", () => {
        // Impossible date e.g. Feb 30 (not representable in Date)
        // But cron doesn't support impossible dates directly in fields as JS Date handles them (auto-corrects).
        // Let's use a schedule that matches nothing within the limits (e.g. strict year constraints if we supported year field, but we don't).

        // Since we don't support year field, any valid cron *will* find a match within a year unless it's logically impossible (e.g. Feb 31).
        // Feb 31: Day 31, Month 2.

        const from = new Date("2023-01-01T00:00:00Z");
        const runs = getNextRuns("0 0 31 2 *", 1, from); // Feb 31st
        expect(runs).toEqual([]);
    });
});
