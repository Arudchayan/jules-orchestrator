type SessionWithUpdateTime = {
  updateTime?: string | null
}

function parseIsoTime(value: string | null | undefined): number | null {
  if (!value) return null

  const time = Date.parse(value)
  return Number.isFinite(time) ? time : null
}

function isoForTime(time: number): string {
  return new Date(time).toISOString()
}

export function filterSessionsUpdatedAfter<T extends SessionWithUpdateTime>(
  sessions: readonly T[],
  cursorIso: string | null | undefined,
): T[] {
  const cursorTime = parseIsoTime(cursorIso)

  return sessions.filter((session) => {
    const updateTime = parseIsoTime(session.updateTime)
    if (updateTime === null) return false
    return cursorTime === null || updateTime > cursorTime
  })
}

export function computeNextCursor(
  sessions: readonly SessionWithUpdateTime[],
  previousCursorIso?: string | null,
): string | null {
  const previousTime = parseIsoTime(previousCursorIso)
  let nextTime = previousTime

  for (const session of sessions) {
    const updateTime = parseIsoTime(session.updateTime)
    if (updateTime === null) continue
    if (nextTime === null || updateTime > nextTime) {
      nextTime = updateTime
    }
  }

  return nextTime === null ? null : isoForTime(nextTime)
}
