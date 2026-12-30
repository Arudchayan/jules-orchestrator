import { describe, expect, it } from "vitest"

import { dateTimeFormatter, formatSessionDate } from "./date-format"

describe("formatSessionDate", () => {
  it("returns Unknown for missing values", () => {
    expect(formatSessionDate()).toBe("Unknown")
    expect(formatSessionDate(null)).toBe("Unknown")
    expect(formatSessionDate("")).toBe("Unknown")
  })

  it("returns invalid date strings verbatim", () => {
    expect(formatSessionDate("not-a-date")).toBe("not-a-date")
  })

  it("formats valid timestamps with the shared en-US formatter", () => {
    const value = "2026-07-25T05:00:00.000Z"
    expect(formatSessionDate(value)).toBe(dateTimeFormatter.format(Date.parse(value)))
  })
})
