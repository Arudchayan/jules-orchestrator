import type { Session } from "@/modules/jules-bridge";
import { repoLabelForSource } from "@/lib/repo-label";

export function getRepoLabelForSession(session: Session): string {
  return repoLabelForSource(session.sourceContext?.source);
}
