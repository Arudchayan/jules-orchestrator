export function describeCron(cron: string): string {
  if (!cron) return ""

  const parts = cron.trim().split(/\s+/)
  if (parts.length !== 5) return "Invalid cron expression"

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts

  const isEvery = (val: string) => val === "*"

  // 1. Every minute (* * * * *)
  if (isEvery(minute) && isEvery(hour) && isEvery(dayOfMonth) && isEvery(month) && isEvery(dayOfWeek)) {
    return "Every minute"
  }

  // 2. Every X minutes (*/5 * * * *)
  if (minute.startsWith("*/") && isEvery(hour) && isEvery(dayOfMonth) && isEvery(month) && isEvery(dayOfWeek)) {
    const step = minute.substring(2)
    return `Every ${step} minutes`
  }

  // 3. Every hour (0 * * * *) or (30 * * * *)
  if (isEvery(hour) && isEvery(dayOfMonth) && isEvery(month) && isEvery(dayOfWeek)) {
    if (minute === "0") return "Every hour"
    if (/^\d+$/.test(minute)) return `Every hour at minute ${minute}`
  }

  // Helper for time formatting
  const formatTime = (h: string, m: string) => {
    const hh = h.padStart(2, "0")
    const mm = m.padStart(2, "0")
    return `${hh}:${mm}`
  }

  // 4. At specific time daily (30 9 * * *)
  if (!isEvery(minute) && !isEvery(hour) && isEvery(dayOfMonth) && isEvery(month) && isEvery(dayOfWeek)) {
    if (/^\d+$/.test(minute) && /^\d+$/.test(hour)) {
      return `At ${formatTime(hour, minute)} every day`
    }
  }

  // 5. At specific time on specific weekday (0 9 * * 1)
  if (!isEvery(minute) && !isEvery(hour) && isEvery(dayOfMonth) && isEvery(month) && !isEvery(dayOfWeek)) {
    if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && /^\d+$/.test(dayOfWeek)) {
      const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
      const dayIndex = parseInt(dayOfWeek, 10)
      if (dayIndex >= 0 && dayIndex <= 6) {
        return `At ${formatTime(hour, minute)} on ${weekdays[dayIndex]}`
      }
    }
  }

  // 6. At specific time on specific day of month (0 0 1 * *)
  if (!isEvery(minute) && !isEvery(hour) && !isEvery(dayOfMonth) && isEvery(month) && isEvery(dayOfWeek)) {
    if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && /^\d+$/.test(dayOfMonth)) {
        return `At ${formatTime(hour, minute)} on day ${dayOfMonth} of every month`
    }
  }

  // Fallback
  return "Custom schedule"
}
