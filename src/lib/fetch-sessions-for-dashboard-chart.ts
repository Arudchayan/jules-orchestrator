import type { JulesClient, Session } from "@/lib/jules-api";
import { getSessionChartWindowBounds } from "@/lib/session-charts";

const PAGE_SIZE = 100;
/** Safety cap so a huge history cannot cause unbounded requests */
const MAX_PAGES = 40;

/**
 * Fetches enough `listSessions` pages so the last 7 local-calendar days are
 * covered for the dashboard chart. Stops early when the API returns sessions
 * older than the chart window (assumes newest-first ordering, typical for list APIs).
 */
export async function fetchSessionsForDashboardChart(
  client: JulesClient,
  now: Date = new Date()
): Promise<Session[]> {
  const { windowStartIso } = getSessionChartWindowBounds(now);
  const acc: Session[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const { sessions, nextPageToken } = await client.listSessions(PAGE_SIZE, pageToken);
    acc.push(...sessions);
    if (!nextPageToken) break;
    const oldestOnPage = sessions[sessions.length - 1];
    if (oldestOnPage?.createTime < windowStartIso) break;
    pageToken = nextPageToken;
  }

  return acc;
}
