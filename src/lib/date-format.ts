import { DEFAULT_LOCALE } from "@/lib/constants"

export const dateTimeFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

export function formatSessionDate(value?: string | null): string {
  if (!value) return "Unknown"
  const parsedTime = Date.parse(value)
  if (Number.isNaN(parsedTime)) return value
  return dateTimeFormatter.format(parsedTime)
}
