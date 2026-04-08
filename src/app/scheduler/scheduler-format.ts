const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "short",
})

export function formatDateTime(date: string | number | Date) {
  return DATE_TIME_FORMATTER.format(
    typeof date === "number"
      ? date
      : typeof date === "string"
        ? Date.parse(date)
        : date.getTime()
  )
}
