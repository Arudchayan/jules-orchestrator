import type { Session } from "@/modules/jules-bridge"

export function getRepoLabelForSession(session: Session): string {
  const source = session.sourceContext?.source
  if (!source) return "Unknown repository"
  const parts = source.split("/").filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`
  }
  return source
}
