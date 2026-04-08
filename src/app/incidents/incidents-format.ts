import { DATE_TIME_FORMATTER } from "./incidents-constants"

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "--"
  return DATE_TIME_FORMATTER.format(Date.parse(value))
}
