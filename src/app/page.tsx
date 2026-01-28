"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  GitPullRequest,
  TrendingUp,
  Zap,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, SessionStatus, Spinner, Button } from "@/components/ui";
import { SessionsOverTimeChart, SessionStatusChart } from "@/components/dashboard-charts";
import { buildSessionChartData } from "@/lib/session-charts";
import { getJulesClient, getSessionId, hasApiKey, type Session } from "@/lib/jules-api";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState, memo } from "react";
import { toast } from "sonner";

// Optimization: Define active states constant outside component to avoid reallocation
const ACTIVE_STATES = new Set([
  "QUEUED",
  "PLANNING",
  "IN_PROGRESS",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK"
]);

// Optimization: Use shared Intl.DateTimeFormat for faster date formatting
const dateFormatter = new Intl.DateTimeFormat("en-US");

// Optimization: Define constant outside component to avoid reallocation on every render
const METRIC_CARD_COLORS = {
  indigo: "from-indigo-500 to-purple-600 shadow-indigo-500/25",
  emerald: "from-emerald-500 to-teal-600 shadow-emerald-500/25",
  amber: "from-amber-500 to-orange-600 shadow-amber-500/25",
  rose: "from-rose-500 to-pink-600 shadow-rose-500/25",
};

// Optimization: Memoize MetricCard to prevent re-renders when parent fetches new data
// but the specific metrics haven't changed.
const MetricCard = memo(function MetricCard({
  title,
  value,
  icon: Icon,
  trend,
  color,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: string;
  color: "indigo" | "emerald" | "amber" | "rose";
}) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white/60 mb-1">{title}</p>
            <p className="text-3xl font-bold animate-count-up">{value}</p>
            {trend && (
              <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                {trend}
              </p>
            )}
          </div>
          <div
            className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${METRIC_CARD_COLORS[color]} shadow-lg flex items-center justify-center`}
          >
            <Icon className="h-7 w-7 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

// Optimization: Memoize SessionCard with a custom comparator.
// The session list is polled frequently (every 30s). The `useQuery` hook often returns
// new object references even if the data hasn't changed. By checking `updateTime`,
// we avoid re-rendering heavy card components (and re-parsing dates) when the session state is stable.
const SessionCard = memo(function SessionCard({ session }: { session: Session }) {
  const sessionId = getSessionId(session);
  const promptText = session.prompt ?? "";
  const promptPreview = promptText.length > 80 ? `${promptText.slice(0, 80)}...` : promptText;
  const hasTruncatedPrompt = promptText.length > 80;

  return (
    <Link href={`/sessions/${sessionId}`}>
      <Card className="transition-all duration-200 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/10 cursor-pointer group">
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-white truncate group-hover:text-indigo-300 transition-colors">
                {session.title || "Untitled Session"}
              </h3>
              <p className="text-sm text-white/50 mt-1">
                <span className="truncate block" title={promptText}>
                  {promptPreview}
                </span>
                {hasTruncatedPrompt && (
                  <>
                    <span className="sr-only">Full prompt: {promptText}</span>
                    <span className="text-xs text-indigo-300/80">View full prompt</span>
                  </>
                )}
              </p>
            </div>
            <SessionStatus state={session.state} />
          </div>
          <div className="flex items-center gap-4 text-xs text-white/40">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {dateFormatter.format(new Date(session.createTime))}
            </span>
            {session.state === "IN_PROGRESS" && (
              <span className="flex items-center gap-1.5 text-indigo-400">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                </span>
                Active
              </span>
            )}
            {session.outputs?.[0]?.pullRequest && (
              <span className="flex items-center gap-1 text-emerald-400">
                <GitPullRequest className="h-3 w-3" />
                PR Created
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}, (prev, next) => {
  // Only re-render if the session has actually been updated.
  // We check ID equality (sanity check) and updateTime.
  return (
    getSessionId(prev.session) === getSessionId(next.session) &&
    prev.session.updateTime === next.session.updateTime
  );
});

function NoApiKeyState() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <div className="h-20 w-20 rounded-3xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/30 flex items-center justify-center mb-6">
        <AlertCircle className="h-10 w-10 text-amber-400" />
      </div>
      <h2 className="text-2xl font-bold mb-2">API Key Required</h2>
      <p className="text-white/60 max-w-md mb-6">
        Connect your Jules API key to start managing sessions and workflows.
      </p>
      <Link href="/settings">
        <Button size="lg">
          <Zap className="h-5 w-5" />
          Configure API Key
        </Button>
      </Link>
    </div>
  );
}

export default function DashboardPage() {
  const hasKey = typeof window !== "undefined" && hasApiKey();
  const client = getJulesClient();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    nextPageToken: undefined as string | undefined,
  });
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => client?.listSessions(pagination.limit) || Promise.resolve({ sessions: [] }),
    enabled: !!client,
    refetchInterval: 30000, // Poll every 30 seconds (balanced performance/responsiveness)
  });

  // Toast Notifications Logic
  const prevSessionsRef = useRef<Record<string, Session>>({});

  useEffect(() => {
    if (!data?.sessions) return;

    const newSessionMap: Record<string, Session> = {};

    // Optimization: Combine loops to process sessions in a single pass O(N)
    data.sessions.forEach(session => {
      const sessionId = getSessionId(session);
      const prevSession = prevSessionsRef.current[sessionId];

      // Check for state changes
      if (prevSession && prevSession.state !== session.state) {
        // State changed
        if (session.state === "COMPLETED") {
          toast.success(`Session "${session.title}" completed!`, {
            description: "All tasks finished successfully.",
          });
        } else if (session.state === "FAILED") {
          toast.error(`Session "${session.title}" failed`, {
            description: "Check the session log for details.",
          });
        } else if (session.state === "AWAITING_PLAN_APPROVAL") {
          toast.info(`Approval Required: "${session.title}"`, {
            description: "Jules has generated a plan that needs your review.",
            action: {
              label: "View",
              onClick: () => window.location.href = `/sessions/${getSessionId(session)}`
            }
          });
        }
      }

      newSessionMap[sessionId] = session;
    });

    prevSessionsRef.current = newSessionMap;

  }, [data?.sessions]);
  const { isError: sourcesError } = useQuery({
    queryKey: ["sources", "health"],
    queryFn: () => client?.listSources(1) || Promise.resolve({ sources: [] }),
    enabled: !!client,
    retry: 1,
    staleTime: 60000,
  });

  useEffect(() => {
    setSessions(data?.sessions || []);
    setPagination((prev) => ({
      ...prev,
      page: 1,
      nextPageToken: data?.nextPageToken,
    }));
    setLoadMoreError(null);
  }, [data]);

  const handleLoadMore = async () => {
    if (!client || !pagination.nextPageToken) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const nextPage = await client.listSessions(pagination.limit, pagination.nextPageToken);
      setSessions((prev) => [...prev, ...(nextPage.sessions || [])]);
      setPagination((prev) => ({
        ...prev,
        page: prev.page + 1,
        nextPageToken: nextPage.nextPageToken,
      }));
    } catch (err) {
      setLoadMoreError(err instanceof Error ? err.message : "Unable to load more sessions.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Optimization: Calculate derived stats in a single pass O(N) instead of 4 passes O(4N)
  const { activeSessions, completedCount, failedCount, prsCreated } = useMemo(() => {
    const active: Session[] = [];
    let completed = 0;
    let failed = 0;
    let prs = 0;

    for (const s of sessions) {
      if (ACTIVE_STATES.has(s.state)) {
        active.push(s);
      }
      if (s.state === "COMPLETED") completed++;
      if (s.state === "FAILED") failed++;
      if (s.outputs?.[0]?.pullRequest) prs++;
    }

    return {
      activeSessions: active,
      completedCount: completed,
      failedCount: failed,
      prsCreated: prs
    };
  }, [sessions]);

  const sessionChartData = useMemo(() => buildSessionChartData(sessions), [sessions]);

  if (!hasKey) {
    return <NoApiKeyState />;
  }

  const errorMessage = error instanceof Error ? error.message : "Unknown error";
  const isApiKeyError =
    typeof errorMessage === "string" &&
    /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(errorMessage);
  const isNetworkError =
    typeof errorMessage === "string" &&
    /failed to fetch|networkerror|network error|timeout|timed out/i.test(errorMessage);

  return (
    <div className="space-y-8 animate-fade-in">
      {sourcesError && (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-6 py-4 text-amber-100 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-amber-300" />
            <div>
              <p className="font-semibold text-amber-100">Unable to validate sources.</p>
              <p className="text-sm text-amber-200/80">
                Please review settings to revalidate your connection.
              </p>
            </div>
          </div>
          <Link href="/settings">
            <Button size="sm" variant="outline">
              Review Settings
            </Button>
          </Link>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
            Command Center
          </h1>
          <p className="text-white/50 mt-1">Monitor and manage your Jules sessions</p>
        </div>
        <Link href="/sessions/new">
          <Button size="lg">
            <Play className="h-5 w-5" />
            New Session
          </Button>
        </Link>
      </div>

      {isError && (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-rose-200">Unable to load sessions</p>
              <p className="text-sm text-white/70">
                {isApiKeyError
                  ? "Your API key was rejected. Update it in settings and try again."
                  : isNetworkError
                    ? "We couldn’t reach the Jules API. Check your connection and retry."
                    : "Something went wrong fetching sessions. Retry in a moment."}
              </p>
            </div>
            <div className="flex gap-2">
              {isApiKeyError && (
                <Link href="/settings">
                  <Button variant="outline" size="sm">
                    Update API Key
                  </Button>
                </Link>
              )}
              <Button size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Active Sessions"
          value={activeSessions.length}
          icon={Zap}
          color="indigo"
        />
        <MetricCard
          title="Completed"
          value={completedCount}
          icon={CheckCircle2}
          color="emerald"
        />
        <MetricCard
          title="Failed"
          value={failedCount}
          icon={XCircle}
          color="rose"
        />
        <MetricCard
          title="PRs Created"
          value={prsCreated}
          icon={GitPullRequest}
          color="amber"
        />
      </div>

      {/* Charts */}
      {sessions.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SessionsOverTimeChart
            data={sessionChartData.overTime}
            hasData={sessionChartData.hasOverTimeData}
          />
          <SessionStatusChart data={sessionChartData.statusDistribution} />
        </div>
      )}

      {/* Active Sessions */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Active Sessions</h2>
          <Link href="/sessions" className="text-sm text-indigo-400 hover:text-indigo-300">
            View All →
          </Link>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner className="h-8 w-8" />
          </div>
        ) : activeSessions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeSessions.slice(0, 6).map((session) => (
              <SessionCard key={getSessionId(session) || session.name} session={session} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-white/50">No active sessions</p>
              <Link href="/sessions/new">
                <Button variant="outline" className="mt-4">
                  Start a Session
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recent Sessions */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Sessions</h2>
        {sessions.length > 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.slice(0, 9).map((session) => (
                <SessionCard key={getSessionId(session) || session.name} session={session} />
              ))}
            </div>
            {pagination.nextPageToken ? (
              <div className="flex justify-center">
                <Button variant="outline" onClick={handleLoadMore} disabled={isLoadingMore}>
                  {isLoadingMore ? <Spinner className="h-4 w-4" /> : "Load more"}
                </Button>
              </div>
            ) : (
              <p className="text-center text-sm text-white/50">All sessions loaded.</p>
            )}
            {loadMoreError && (
              <p className="text-center text-sm text-rose-200">{loadMoreError}</p>
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-white/50">No sessions yet</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
