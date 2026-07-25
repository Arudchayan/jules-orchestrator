export type FailureCategory =
  | "deps"
  | "tests"
  | "permissions"
  | "ambiguous"
  | "timeout"
  | "unknown"

const FAILURE_PATTERNS: readonly [FailureCategory, RegExp][] = [
  ["permissions", /\b(401|403|unauthori[sz]ed|forbidden|permission denied|access denied|not allowed)\b/i],
  ["timeout", /\b(timed?\s*out|timeout|deadline exceeded|exceeded.*time|took too long)\b/i],
  ["deps", /\b(npm err|pnpm|yarn|dependency|dependencies|peer dep|lockfile|module not found|cannot find module|package not found)\b/i],
  ["tests", /\b(test(s|ing)? failed|failing test|assertion|expected .* received|jest|vitest|playwright|pytest|rspec)\b/i],
  ["ambiguous", /\b(ambiguous|unclear|cannot determine|could not determine|need clarification|insufficient information)\b/i],
]

export function classifyFailure(reason: string): FailureCategory {
  const normalized = reason.trim()
  if (!normalized) return "unknown"

  const match = FAILURE_PATTERNS.find(([, pattern]) => pattern.test(normalized))
  return match?.[0] ?? "unknown"
}
