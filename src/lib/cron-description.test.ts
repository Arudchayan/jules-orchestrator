import { describe, it, expect } from "vitest"
import { describeCron } from "./cron-description"

describe("describeCron", () => {
    it("should describe every minute", () => {
        expect(describeCron("* * * * *")).toBe("Every minute")
    })

    it("should describe every X minutes", () => {
        expect(describeCron("*/5 * * * *")).toBe("Every 5 minutes")
        expect(describeCron("*/15 * * * *")).toBe("Every 15 minutes")
    })

    it("should describe every hour", () => {
        expect(describeCron("0 * * * *")).toBe("Every hour")
        expect(describeCron("30 * * * *")).toBe("Every hour at minute 30")
    })

    it("should describe daily schedule", () => {
        expect(describeCron("30 9 * * *")).toBe("At 09:30 every day")
        expect(describeCron("0 14 * * *")).toBe("At 14:00 every day")
    })

    it("should describe weekly schedule", () => {
        expect(describeCron("0 9 * * 1")).toBe("At 09:00 on Monday")
        expect(describeCron("30 18 * * 5")).toBe("At 18:30 on Friday")
        expect(describeCron("0 0 * * 0")).toBe("At 00:00 on Sunday")
    })

    it("should describe monthly schedule", () => {
        expect(describeCron("0 0 1 * *")).toBe("At 00:00 on day 1 of every month")
        expect(describeCron("0 12 15 * *")).toBe("At 12:00 on day 15 of every month")
    })

    it("should handle invalid inputs", () => {
        expect(describeCron("")).toBe("")
        expect(describeCron("invalid")).toBe("Invalid cron expression")
    })

    it("should fallback to custom schedule for complex expressions", () => {
        expect(describeCron("0 9-17 * * *")).toBe("Custom schedule")
        expect(describeCron("0 9,12 * * *")).toBe("Custom schedule")
    })
})
