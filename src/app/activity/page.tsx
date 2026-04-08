"use client"

import { useQuery } from "@tanstack/react-query"
import {
  Activity as ActivityIcon,
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  GitBranch,
  Play,
  RefreshCw,
  Search,
  User,
  Webhook,
  XCircle,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { useGlobalNow } from "@/hooks/use-global-now"
import { ActivityOriginatorFilter } from "@/components/activity-originator-filter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ActivityOriginator,
  enrichActivities,
  filterActivitiesByOriginators,
  getOriginatorLabel,
  parseActivityMetadata,
  resolveActivityOriginator,
} from "@/lib/activity"

interface ActivityItem {
  id: string
  type: string
  action: string
  entityType: string
  entityId: string
  metadata: string | null
  parsedMetadata?: Record<string, unknown>
  originator?: ActivityOriginator
  createdAt: string
  timestamp?: number
  user: {
    id: string
    name: string | null
    email: string
    image: string | null
  } | null
  session: {
    id: string
    title: string | null
    state: string
  } | null
}

interface ActivityResponse {
  activities: ActivityItem[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

const ACTIVITY_ICONS: Record<string, React.ElementType> = {
  session_created: Play,
  session_completed: CheckCircle2,
  session_failed: XCircle,
  workflow_run: GitBranch,
  integration_event: Webhook,
  approval: AlertCircle,
  notification: Bell,
}

const ACTIVITY_COLORS: Record<string, string> = {
  session_created: "text-primary",
  session_completed: "text-primary",
  session_failed: "text-destructive",
  workflow_run: "text-primary",
  integration_event: "text-accent",
  approval: "text-accent",
  notification: "text-primary",
}

const ACTION_BADGES: Record<
  string,
  { variant: "default" | "secondary" | "destructive" | "outline"; label: string }
> = {
  created: { variant: "default", label: "Created" },
  started: { variant: "default", label: "Started" },
  completed: { variant: "outline", label: "Completed" }, // Use outline + success class if needed
  failed: { variant: "destructive", label: "Failed" },
  updated: { variant: "secondary", label: "Updated" },
  deleted: { variant: "destructive", label: "Deleted" },
  approved: { variant: "outline", label: "Approved" },
  rejected: { variant: "destructive", label: "Rejected" },
}

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
})

function formatTimeAgo(timestamp: number, nowMs: number): string {
  const seconds = Math.floor((nowMs - timestamp) / 1000)

  if (seconds < 60) return "just now"
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`
  return DATE_FORMATTER.format(timestamp)
}

function ActivityTime({ timestamp }: { timestamp: number }) {
  const now = useGlobalNow()

  return (
    <span className="text-xs text-muted-foreground">
      {formatTimeAgo(timestamp, now)}
    </span>
  )
}

function LastHourStat({ activities }: { activities: ActivityItem[] }) {
  const now = useGlobalNow()

  const count = useMemo(() => {
    const oneHourAgo = now - 3600000
    let c = 0
    for (const activity of activities) {
      const ts = activity.timestamp ?? Date.parse(activity.createdAt)
      if (ts > oneHourAgo) {
        c++
      }
    }
    return c
  }, [activities, now])

  return <p className="text-2xl font-bold">{count}</p>
}

function ActivityCard({ activity }: { activity: ActivityItem }) {
  const Icon = ACTIVITY_ICONS[activity.type] || ActivityIcon
  const iconColor = ACTIVITY_COLORS[activity.type] || "text-muted-foreground"
  const actionBadge = ACTION_BADGES[activity.action]
  const metadata = activity.parsedMetadata ?? parseActivityMetadata(activity.metadata)
  const originator = activity.originator ?? resolveActivityOriginator(activity)
  const originatorLabel = getOriginatorLabel(originator)
  const originatorVariant =
    originator === "user"
      ? "default"
      : originator === "system"
      ? "secondary"
      : originator === "bot"
      ? "outline"
      : "secondary"

  return (
    <div className="flex gap-3 md:gap-4 p-3 md:p-4 rounded-xl border bg-card hover:bg-accent/50 transition-all group">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/50 ${iconColor}`}>
        <Icon className="h-5 w-5" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium capitalize">{activity.type.replace(/_/g, " ")}</span>
          {actionBadge && (
            <Badge variant={actionBadge.variant}>{actionBadge.label}</Badge>
          )}
          <Badge variant={originatorVariant}>{originatorLabel}</Badge>
        </div>

        <p className="text-sm text-muted-foreground mt-1">
          {activity.entityType}: {activity.entityId.slice(0, 8)}...
          {activity.session && (
            <Link
              href={`/sessions/${activity.session.id}`}
              className="ml-2 text-primary hover:underline"
            >
              {activity.session.title || "Untitled Session"}
            </Link>
          )}
        </p>

        {Object.keys(metadata).length > 0 && (
          <div className="mt-2 text-xs text-muted-foreground/80">
            {Object.entries(metadata)
              .slice(0, 3)
              .map(([key, value]) => (
                <span key={key} className="mr-3">
                  {key}: {String(value).slice(0, 30)}
                </span>
              ))}
          </div>
        )}
      </div>

      <div className="flex flex-col items-end gap-2 shrink-0">
        <ActivityTime timestamp={activity.timestamp ?? Date.parse(activity.createdAt)} />
        {activity.user && (
          <div className="flex items-center gap-1">
            {activity.user.image ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={activity.user.image}
                alt={activity.user.name || "User"}
                className="h-5 w-5 rounded-full"
              />
            ) : (
              <User className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="text-xs text-muted-foreground hidden sm:inline-block">
              {activity.user.name || activity.user.email}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ActivityPage() {
  const [filter, setFilter] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [originatorFilters, setOriginatorFilters] = useState<ActivityOriginator[]>([
    "user",
    "system",
    "bot",
  ])
  const [limit, setLimit] = useState(50)
  // Use a stable cache map to avoid re-parsing JSON for existing activities
  const cache = useMemo(
    () =>
      new Map<
        string,
        {
          originator: ActivityOriginator
          parsedMetadata: Record<string, unknown>
          timestamp: number
        }
      >(),
    []
  )

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery<ActivityResponse>({
    queryKey: ["activity", filter, limit],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: String(limit) })
      if (filter) params.set("type", filter)
      const response = await fetch(`/api/activity?${params}`)
      if (!response.ok) throw new Error("Failed to fetch activity")
      return response.json()
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  })

  const filterOptions = [
    { value: null, label: "All Activity" },
    { value: "session_created", label: "Sessions Created" },
    { value: "session_completed", label: "Sessions Completed" },
    { value: "session_failed", label: "Sessions Failed" },
    { value: "workflow_run", label: "Workflow Runs" },
    { value: "integration_event", label: "Integration Events" },
    { value: "approval", label: "Approvals" },
  ]

  const activitiesWithOriginator = useMemo(() => {
    return enrichActivities(data?.activities, cache)
  }, [data?.activities, cache])

  type SearchableActivity = typeof activitiesWithOriginator[0] & { _searchIndex: string }
  const searchableActivities: SearchableActivity[] = useMemo(() => {
    return activitiesWithOriginator.map((activity) => {
      const metadataText = activity.metadata || ""
      const userText = activity.user
        ? `${activity.user.name ?? ""} ${activity.user.email}`
        : ""
      const sessionText = activity.session?.title ?? ""
      const _searchIndex = (
        activity.type + " " +
        activity.action + " " +
        activity.entityType + " " +
        activity.entityId + " " +
        metadataText + " " +
        userText + " " +
        sessionText
      ).toLowerCase()

      return { ...activity, _searchIndex }
    })
  }, [activitiesWithOriginator])

  const visibleActivities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    const searchFiltered = query
      ? searchableActivities.filter((activity) => activity._searchIndex.includes(query))
      : searchableActivities

    return filterActivitiesByOriginators(searchFiltered, originatorFilters)
  }, [searchableActivities, originatorFilters, searchQuery])

  const stats = useMemo(() => {
    let completed = 0
    let failed = 0
    for (const activity of visibleActivities) {
      if (activity.action === "completed") completed++
      if (activity.action === "failed") failed++
    }
    return {
      total: visibleActivities.length,
      completed,
      failed,
    }
  }, [visibleActivities])

  return (
    <div className="flex flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Activity</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sessions and workflows</p>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search activity..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-full"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            <select
              value={filter || ""}
              onChange={(e) => setFilter(e.target.value || null)}
              className="h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {filterOptions.map((option) => (
                <option key={option.value || "all"} value={option.value || ""}>
                  {option.label}
                </option>
              ))}
            </select>
            <ActivityOriginatorFilter
              selectedOriginators={originatorFilters}
              onChange={setOriginatorFilters}
            />
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {isError && (
        <Card className="border-destructive/50 bg-destructive/10" role="alert">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load activity"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      {data && !isError && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <Card>
            <CardContent className="p-3 md:p-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <ActivityIcon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Events</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <CheckCircle2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {stats.completed}
                </p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10">
                <XCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {stats.failed}
                </p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                <Clock className="h-5 w-5 text-accent" />
              </div>
              <div>
                <LastHourStat activities={visibleActivities} />
                <p className="text-xs text-muted-foreground">Last Hour</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Activity List */}
      {isLoading ? (
        <div className="space-y-3 py-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : visibleActivities.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <ActivityIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            {searchQuery ? (
              <>
                <p className="text-muted-foreground">No activity found matching &quot;{searchQuery}&quot;</p>
                <Button variant="link" onClick={() => setSearchQuery("")} className="mt-2 text-muted-foreground">
                  Clear search
                </Button>
              </>
            ) : (
              <>
                <p className="text-muted-foreground">No activity yet</p>
                <p className="text-sm text-muted-foreground/80 mt-2">
                  Activity will appear here as sessions run and workflows execute.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleActivities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}

          {data?.pagination.hasMore && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => setLimit((l) => l + 50)}
              >
                Load More
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
