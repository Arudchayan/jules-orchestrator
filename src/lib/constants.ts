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

/** Session detail page poll while session is in an active state. */
export const SESSION_DETAIL_REFETCH_MS_ACTIVE = 3_000

/** Prefix for client-only optimistic chat activity IDs. */
export const OPTIMISTIC_ACTIVITY_ID_PREFIX = "optimistic-"
