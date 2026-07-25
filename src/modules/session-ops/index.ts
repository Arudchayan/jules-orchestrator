export const SESSION_OPS_MODULE = "session-ops" as const;

export interface SessionHero {
  id: string;
  title: string;
  description?: string;
  sessionId?: string;
}
