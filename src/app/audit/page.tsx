"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity as ActivityIcon,
  Download,
  Filter,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ActivityOriginatorFilter } from "@/components/activity-originator-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  ActivityOriginator,
  enrichActivities,
  filterActivitiesByOriginators,
  getOriginatorLabel,
  resolveActivityOriginator,
} from "@/lib/activity";

interface AuditLogItem {
  id: string;
  type: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: string | null;
  parsedMetadata?: Record<string, unknown>;
  originator?: ActivityOriginator;
  createdAt: string;
  timestamp?: number;
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  session: {
    id: string;
    title: string | null;
    state: string;
  } | null;
}

interface AuditLogResponse {
  activities: AuditLogItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

const DATE_RANGE_OPTIONS = [
  { value: "all", label: "All time", rangeMs: null },
  { value: "24h", label: "Last 24 hours", rangeMs: 24 * 60 * 60 * 1000 },
  { value: "7d", label: "Last 7 days", rangeMs: 7 * 24 * 60 * 60 * 1000 },
  { value: "30d", label: "Last 30 days", rangeMs: 30 * 24 * 60 * 60 * 1000 },
];

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatAuditTimestamp(timestamp: number) {
  return DATE_TIME_FORMATTER.format(timestamp);
}

export default function AuditLogPage() {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<string>("7d");
  const [search, setSearch] = useState<string>("");
  const [originatorFilters, setOriginatorFilters] = useState<
    ActivityOriginator[]
  >(["user", "system", "bot"]);
  const [limit, setLimit] = useState(100);
  const [now, setNow] = useState<number>(() => Date.now());
  const cache = useMemo(
    () =>
      new Map<
        string,
        {
          originator: ActivityOriginator;
          parsedMetadata: Record<string, unknown>;
          timestamp: number;
        }
      >(),
    [],
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const { data, isLoading, refetch } = useQuery<AuditLogResponse>({
    queryKey: ["audit-log", limit],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: String(limit) });
      const response = await fetch(`/api/activity?${params}`);
      if (!response.ok) throw new Error("Failed to fetch audit logs");
      return response.json();
    },
    refetchInterval: 45000,
  });

  const activitiesWithOriginator = useMemo(() => {
    return enrichActivities(data?.activities, cache);
  }, [data?.activities, cache]);

  const { typeOptions, actionOptions, entityOptions } = useMemo(() => {
    const types = new Set<string>();
    const actions = new Set<string>();
    const entities = new Set<string>();
    for (const activity of activitiesWithOriginator) {
      types.add(activity.type);
      actions.add(activity.action);
      entities.add(activity.entityType);
    }
    return {
      typeOptions: ["all", ...Array.from(types).sort()],
      actionOptions: ["all", ...Array.from(actions).sort()],
      entityOptions: ["all", ...Array.from(entities).sort()],
    };
  }, [activitiesWithOriginator]);

  const dateRangeMs = useMemo(() => {
    return (
      DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)
        ?.rangeMs ?? null
    );
  }, [dateRange]);

  const filteredByOriginator = useMemo(() => {
    return filterActivitiesByOriginators(
      activitiesWithOriginator,
      originatorFilters,
    );
  }, [activitiesWithOriginator, originatorFilters]);

  // Optimization: Pre-calculate search index to avoid expensive operations during filtering
  type SearchableActivity = AuditLogItem & {
    searchIndex: string;
    _timestamp: number;
  };
  const searchableActivities: SearchableActivity[] = useMemo(() => {
    return filteredByOriginator.map((activity) => {
      const metadataText = activity.metadata ?? "";
      const userText = activity.user
        ? `${activity.user.name ?? ""} ${activity.user.email}`
        : "";
      const searchIndex = (
        activity.type +
        " " +
        activity.action +
        " " +
        activity.entityType +
        " " +
        activity.entityId +
        " " +
        metadataText +
        " " +
        userText
      ).toLowerCase();

      const _timestamp = activity.timestamp ?? Date.parse(activity.createdAt);
      return { ...activity, searchIndex, _timestamp };
    });
  }, [filteredByOriginator]);

  const visibleLogs = useMemo(() => {
    const searchValue = search.trim().toLowerCase();
    const minTimestamp = dateRangeMs ? now - dateRangeMs : null;

    return searchableActivities.filter((activity) => {
      if (typeFilter !== "all" && activity.type !== typeFilter) return false;
      if (actionFilter !== "all" && activity.action !== actionFilter)
        return false;
      if (entityFilter !== "all" && activity.entityType !== entityFilter)
        return false;
      if (minTimestamp && activity._timestamp < minTimestamp) return false;

      if (!searchValue) return true;

      return activity.searchIndex.includes(searchValue);
    });
  }, [
    actionFilter,
    dateRangeMs,
    entityFilter,
    searchableActivities,
    now,
    search,
    typeFilter,
  ]);

  const handleExportCsv = () => {
    if (!visibleLogs || visibleLogs.length === 0) return;

    const headers = [
      "ID",
      "Timestamp",
      "Type",
      "Action",
      "Entity Type",
      "Entity ID",
      "Originator",
      "User",
    ];
    const rows = visibleLogs.map((activity) => [
      activity.id,
      activity.createdAt,
      activity.type,
      activity.action,
      activity.entityType,
      activity.entityId,
      getOriginatorLabel(activity.originator || "unknown"),
      activity.user?.email || "N/A",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `audit-log-${new Date().toISOString().substring(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => {
    const users = new Set<string>();
    let last24HoursCount = 0;
    const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;
    for (const activity of visibleLogs) {
      if (activity.user?.email) {
        users.add(activity.user.email);
      }
      if (activity._timestamp > twentyFourHoursAgo) {
        last24HoursCount++;
      }
    }
    return {
      total: visibleLogs.length,
      uniqueActors: users.size,
      last24Hours: last24HoursCount,
    };
  }, [now, visibleLogs]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Audit Log
          </h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">
            Review security-sensitive events and operational changes in one
            place.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={visibleLogs.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Refresh
          </Button>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-3 gap-2 md:gap-4">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Events in view</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <UserIcon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.uniqueActors}</p>
                <p className="text-xs text-muted-foreground">Unique actors</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                <ActivityIcon className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.last24Hours}</p>
                <p className="text-xs text-muted-foreground">Last 24 hours</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Filter className="h-4 w-4" />
            Filters
          </div>
          <div className="grid gap-2 grid-cols-2 md:grid-cols-2 xl:grid-cols-6">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by actor, entity, or metadata"
              className="xl:col-span-2"
            />
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {typeOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All types" : option}
                </option>
              ))}
            </select>
            <select
              value={actionFilter}
              onChange={(event) => setActionFilter(event.target.value)}
              className="h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {actionOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All actions" : option}
                </option>
              ))}
            </select>
            <select
              value={entityFilter}
              onChange={(event) => setEntityFilter(event.target.value)}
              className="h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {entityOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "all" ? "All entities" : option}
                </option>
              ))}
            </select>
            <select
              value={dateRange}
              onChange={(event) => setDateRange(event.target.value)}
              className="h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {DATE_RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="xl:col-span-2">
              <ActivityOriginatorFilter
                selectedOriginators={originatorFilters}
                onChange={setOriginatorFilters}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner className="h-8 w-8" />
        </div>
      ) : visibleLogs.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <ShieldCheck className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <p className="text-muted-foreground">
              No audit events match these filters.
            </p>
            <p className="text-sm text-muted-foreground/80 mt-2">
              Try expanding the date range or clearing filters to see more
              activity.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleLogs.map((activity) => {
            const originator =
              activity.originator ?? resolveActivityOriginator(activity);
            const metadata = activity.parsedMetadata ?? {};
            const actor =
              activity.user?.name || activity.user?.email || "System";
            const actorEmail = activity.user?.email;
            const originatorLabel = getOriginatorLabel(originator);
            const originatorVariant =
              originator === "user"
                ? "default"
                : originator === "system"
                  ? "secondary"
                  : originator === "bot"
                    ? "outline"
                    : "secondary";

            return (
              <div
                key={activity.id}
                className="flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all hover:bg-accent/40"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="capitalize">
                    {activity.type.replace(/_/g, " ")}
                  </Badge>
                  <Badge variant="secondary" className="capitalize">
                    {activity.action}
                  </Badge>
                  <Badge variant={originatorVariant}>{originatorLabel}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatAuditTimestamp(activity._timestamp)}
                  </span>
                </div>

                <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{actor}</span>
                    {actorEmail && (
                      <span className="text-xs text-muted-foreground">
                        {actorEmail}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">•</span>
                    <span>
                      {activity.entityType} {activity.entityId.slice(0, 10)}
                    </span>
                  </div>
                  {Object.keys(metadata).length > 0 && (
                    <div className="flex flex-wrap gap-3 text-xs">
                      {Object.entries(metadata)
                        .slice(0, 4)
                        .map(([key, value]) => (
                          <span key={key}>
                            {key}: {String(value).slice(0, 40)}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {data?.pagination.hasMore && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => setLimit((value) => value + 100)}
              >
                Load More
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
