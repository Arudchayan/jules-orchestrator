"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity,
  Zap,
  GitBranch,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Webhook,
  Bell,
  User,
  RefreshCw,
  Filter,
} from "lucide-react";
import { Card, CardContent, Button, Spinner, Badge } from "@/components/ui";
import Link from "next/link";

interface ActivityItem {
  id: string;
  type: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: string | null;
  createdAt: string;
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

interface ActivityResponse {
  activities: ActivityItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

const ACTIVITY_ICONS: Record<string, React.ElementType> = {
  session_created: Play,
  session_completed: CheckCircle2,
  session_failed: XCircle,
  workflow_run: GitBranch,
  integration_event: Webhook,
  approval: AlertCircle,
  notification: Bell,
};

const ACTIVITY_COLORS: Record<string, string> = {
  session_created: "text-indigo-400",
  session_completed: "text-emerald-400",
  session_failed: "text-rose-400",
  workflow_run: "text-purple-400",
  integration_event: "text-amber-400",
  approval: "text-yellow-400",
  notification: "text-blue-400",
};

const ACTION_BADGES: Record<string, { variant: "success" | "error" | "warning" | "default" | "secondary"; label: string }> = {
  created: { variant: "default", label: "Created" },
  started: { variant: "default", label: "Started" },
  completed: { variant: "success", label: "Completed" },
  failed: { variant: "error", label: "Failed" },
  updated: { variant: "secondary", label: "Updated" },
  deleted: { variant: "error", label: "Deleted" },
  approved: { variant: "success", label: "Approved" },
  rejected: { variant: "error", label: "Rejected" },
};

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

function ActivityCard({ activity }: { activity: ActivityItem }) {
  const Icon = ACTIVITY_ICONS[activity.type] || Activity;
  const iconColor = ACTIVITY_COLORS[activity.type] || "text-white/60";
  const actionBadge = ACTION_BADGES[activity.action];
  const metadata = activity.metadata ? JSON.parse(activity.metadata) : {};

  return (
    <div className="flex gap-4 p-4 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all group">
      <div className={`h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center ${iconColor}`}>
        <Icon className="h-5 w-5" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium capitalize">{activity.type.replace(/_/g, " ")}</span>
          {actionBadge && (
            <Badge variant={actionBadge.variant}>{actionBadge.label}</Badge>
          )}
        </div>

        <p className="text-sm text-white/60 mt-1">
          {activity.entityType}: {activity.entityId.slice(0, 8)}...
          {activity.session && (
            <Link
              href={`/sessions/${activity.session.id}`}
              className="ml-2 text-indigo-400 hover:text-indigo-300"
            >
              {activity.session.title || "Untitled Session"}
            </Link>
          )}
        </p>

        {Object.keys(metadata).length > 0 && (
          <div className="mt-2 text-xs text-white/40">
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

      <div className="flex flex-col items-end gap-2">
        <span className="text-xs text-white/40">{formatTimeAgo(activity.createdAt)}</span>
        {activity.user && (
          <div className="flex items-center gap-1">
            {activity.user.image ? (
              <img
                src={activity.user.image}
                alt={activity.user.name || "User"}
                className="h-5 w-5 rounded-full"
              />
            ) : (
              <User className="h-4 w-4 text-white/40" />
            )}
            <span className="text-xs text-white/40">{activity.user.name || activity.user.email}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ActivityPage() {
  const [filter, setFilter] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);

  const { data, isLoading, refetch } = useQuery<ActivityResponse>({
    queryKey: ["activity", filter, limit],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (filter) params.set("type", filter);
      const response = await fetch(`/api/activity?${params}`);
      if (!response.ok) throw new Error("Failed to fetch activity");
      return response.json();
    },
    refetchInterval: 30000,
  });

  const filterOptions = [
    { value: null, label: "All Activity" },
    { value: "session_created", label: "Sessions Created" },
    { value: "session_completed", label: "Sessions Completed" },
    { value: "session_failed", label: "Sessions Failed" },
    { value: "workflow_run", label: "Workflow Runs" },
    { value: "integration_event", label: "Integration Events" },
    { value: "approval", label: "Approvals" },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity Feed</h1>
          <p className="text-white/50 mt-1">Real-time activity across all sessions and workflows</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filter || ""}
            onChange={(e) => setFilter(e.target.value || null)}
            className="h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white text-sm"
          >
            {filterOptions.map((option) => (
              <option key={option.value || "all"} value={option.value || ""}>
                {option.label}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                <Activity className="h-5 w-5 text-indigo-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{data.pagination.total}</p>
                <p className="text-xs text-white/50">Total Events</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {data.activities.filter((a) => a.action === "completed").length}
                </p>
                <p className="text-xs text-white/50">Completed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-500/20 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-rose-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {data.activities.filter((a) => a.action === "failed").length}
                </p>
                <p className="text-xs text-white/50">Failed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {data.activities.filter((a) => {
                    // Safe calculation that doesn't rely on impure render
                    const created = new Date(a.createdAt).getTime();
                    // Use activity.metadata timestamp if available, otherwise just count recent in list
                    // This is an approximation based on the fetched data
                    const oneHourAgo = new Date();
                    oneHourAgo.setHours(oneHourAgo.getHours() - 1);
                    return created > oneHourAgo.getTime();
                  }).length}
                </p>
                <p className="text-xs text-white/50">Last Hour</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Activity List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner className="h-8 w-8" />
        </div>
      ) : data?.activities.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Activity className="h-12 w-12 text-white/20 mx-auto mb-4" />
            <p className="text-white/50">No activity yet</p>
            <p className="text-sm text-white/30 mt-2">
              Activity will appear here as sessions run and workflows execute.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data?.activities.map((activity) => (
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
  );
}
