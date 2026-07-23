/** Default locale for date/number formatters when browser locale is unavailable (SSR). */
export const DEFAULT_LOCALE = "en-US"

/** Jules session states treated as “active” for polling backoff. */
export const JULES_ACTIVE_SESSION_STATES = new Set<string>([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
])

/** Dashboard sessions query auto-refresh when there are active Jules sessions. */
export const DASHBOARD_REFETCH_MS_ACTIVE = 30_000

/** Dashboard sessions query when no active sessions (reduces API churn). */
export const DASHBOARD_REFETCH_MS_IDLE = 60_000

/** Sessions list page auto-refresh when any session is in an active state. */
export const SESSIONS_LIST_REFETCH_MS_ACTIVE = 15_000

/** Sessions list page when nothing is actively running. */
export const SESSIONS_LIST_REFETCH_MS_IDLE = 60_000

/** Session detail page poll while session is in an active state. */
export const SESSION_DETAIL_REFETCH_MS_ACTIVE = 3_000

/** Session detail idle/terminal poll interval (effectively paused via `false` in query). */
export const SESSION_DETAIL_REFETCH_MS_IDLE = false as const

/** Default page size for Jules listSessions calls. */
export const SESSIONS_PAGE_SIZE = 50

/** Prefix for client-only optimistic chat activity IDs. */
export const OPTIMISTIC_ACTIVITY_ID_PREFIX = "optimistic-"
