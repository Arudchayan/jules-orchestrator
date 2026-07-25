type TelemetryRun = {
  id: string;
  workflowId: string;
  status: string;
};

type TelemetrySession = {
  id: string;
  julesSessionId?: string | null;
  state: string;
  workflowRunId?: string | null;
  prUrl?: string | null;
};

type TelemetryOperatorEvent = {
  type: string;
  sessionId?: string | null;
};

export type WorkflowRunTelemetryJoin = {
  runId: string;
  workflowId: string;
  status: string;
  sessionIds: string[];
  sessionStates: string[];
  pullRequestUrls: string[];
  operatorEventTypes: string[];
};

export function buildWorkflowRunTelemetryJoin({
  run,
  sessions,
  operatorEvents,
}: {
  run: TelemetryRun;
  sessions: TelemetrySession[];
  operatorEvents: TelemetryOperatorEvent[];
}): WorkflowRunTelemetryJoin {
  const runSessions = sessions.filter((session) => session.workflowRunId === run.id);
  const localSessionIds = new Set(runSessions.map((session) => session.id));

  return {
    runId: run.id,
    workflowId: run.workflowId,
    status: run.status,
    sessionIds: runSessions.map((session) => session.julesSessionId ?? session.id),
    sessionStates: Array.from(new Set(runSessions.map((session) => session.state))),
    pullRequestUrls: runSessions.flatMap((session) => (session.prUrl ? [session.prUrl] : [])),
    operatorEventTypes: operatorEvents
      .filter((event) => event.sessionId && localSessionIds.has(event.sessionId))
      .map((event) => event.type),
  };
}
