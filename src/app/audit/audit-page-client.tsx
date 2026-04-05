"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AUDIT_DATE_RANGE_OPTIONS } from "./audit-constants";
import type { AuditLogItem, AuditLogResponse } from "./audit-types";
import { AuditFilterCard } from "./components/audit-filter-card";
import { AuditLogEntryCard } from "./components/audit-log-entry-card";
import { AuditLogListSkeleton } from "./components/audit-log-list-skeleton";
import { AuditStatsRow } from "./components/audit-stats-row";
import {
  type ActivityOriginator,
  enrichActivities,
  filterActivitiesByOriginators,
  getOriginatorLabel,
} from "@/lib/activity";

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatAuditTimestamp(timestamp: number) {
  return DATE_TIME_FORMATTER.format(timestamp);
}

export function AuditPageClient() {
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
    refetchIntervalInBackground: false,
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
      AUDIT_DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)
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
          <p className="mt-1 text-sm text-muted-foreground">Security and admin events</p>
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
        <AuditStatsRow
          total={stats.total}
          uniqueActors={stats.uniqueActors}
          last24Hours={stats.last24Hours}
        />
      )}

      <AuditFilterCard
        search={search}
        onSearchChange={setSearch}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        actionFilter={actionFilter}
        onActionFilterChange={setActionFilter}
        entityFilter={entityFilter}
        onEntityFilterChange={setEntityFilter}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        typeOptions={typeOptions}
        actionOptions={actionOptions}
        entityOptions={entityOptions}
        originatorFilters={originatorFilters}
        onOriginatorFiltersChange={setOriginatorFilters}
      />

      {isLoading ? (
        <AuditLogListSkeleton />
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
          {visibleLogs.map((activity) => (
            <AuditLogEntryCard
              key={activity.id}
              activity={activity}
              formatTimestamp={formatAuditTimestamp}
            />
          ))}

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
