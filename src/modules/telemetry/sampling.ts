export function deterministicSample<T>(
  items: readonly T[],
  everyNth: number,
  offset = 0,
): T[] {
  const interval = Math.max(1, Math.trunc(everyNth))
  const start = Math.max(0, Math.trunc(offset))

  return items.filter((_, index) => (index + start) % interval === 0)
}
