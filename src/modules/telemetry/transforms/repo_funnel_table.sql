-- DE filler: repo-level funnel table for snapshot triage.
CREATE TABLE IF NOT EXISTS telemetry_repo_funnel_daily (
  day date NOT NULL,
  repo text NOT NULL,
  total_sessions integer NOT NULL,
  needs_you_sessions integer NOT NULL,
  failed_sessions integer NOT NULL,
  completed_sessions integer NOT NULL,
  pr_sessions integer NOT NULL,
  PRIMARY KEY (day, repo)
);

INSERT INTO telemetry_repo_funnel_daily (
  day,
  repo,
  total_sessions,
  needs_you_sessions,
  failed_sessions,
  completed_sessions,
  pr_sessions
)
SELECT
  date_trunc('day', coalesce("updateTime", "createTime", "syncedAt"))::date AS day,
  coalesce("source", 'unknown') AS repo,
  count(*)::integer AS total_sessions,
  count(*) FILTER (WHERE "state" IN ('AWAITING_USER_FEEDBACK', 'AWAITING_PLAN_APPROVAL'))::integer,
  count(*) FILTER (WHERE "state" = 'FAILED')::integer,
  count(*) FILTER (WHERE "state" = 'COMPLETED')::integer,
  count(*) FILTER (WHERE "hasPr")::integer
FROM "JulesSessionSnapshot"
GROUP BY 1, 2
ON CONFLICT (day, repo) DO UPDATE SET
  total_sessions = EXCLUDED.total_sessions,
  needs_you_sessions = EXCLUDED.needs_you_sessions,
  failed_sessions = EXCLUDED.failed_sessions,
  completed_sessions = EXCLUDED.completed_sessions,
  pr_sessions = EXCLUDED.pr_sessions;
