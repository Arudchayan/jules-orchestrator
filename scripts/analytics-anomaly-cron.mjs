#!/usr/bin/env node

/**
 * O4 anomaly cron helper.
 *
 * Reads /api/analytics/summary and optionally posts to Slack when the summary
 * reports a failure spike. The API route itself queues an in-app Notification row.
 *
 * Required:
 *   ANALYTICS_BASE_URL=https://ops.example.com
 * Optional:
 *   ANALYTICS_COOKIE='next-auth.session-token=...'
 *   SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
 */

const baseUrl = process.env.ANALYTICS_BASE_URL;
if (!baseUrl) {
  console.log(
    JSON.stringify({
      ok: false,
      reason: "ANALYTICS_BASE_URL is not set",
      dryRun: true,
    }),
  );
  process.exit(0);
}

const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/analytics/summary`, {
  headers: process.env.ANALYTICS_COOKIE ? { Cookie: process.env.ANALYTICS_COOKIE } : {},
});

if (!response.ok) {
  console.log(JSON.stringify({ ok: false, status: response.status }));
  process.exit(1);
}

const body = await response.json();
const spike = body?.metrics?.failureSpike;

if (spike?.isSpike && process.env.SLACK_WEBHOOK_URL) {
  await fetch(process.env.SLACK_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: `Jules failure spike detected: latest=${spike.latest}, baseline=${spike.baseline}`,
    }),
  });
}

console.log(
  JSON.stringify({
    ok: true,
    spikeDetected: Boolean(spike?.isSpike),
    slackNotified: Boolean(spike?.isSpike && process.env.SLACK_WEBHOOK_URL),
  }),
);
