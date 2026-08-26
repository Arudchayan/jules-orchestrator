import type { JulesClient, Session } from "@/modules/jules-bridge";
import { getSessionChartWindowBounds } from "@/lib/session-charts";

const PAGE_SIZE = 100;
/** Safety cap so a huge history cannot cause unbounded requests */
const MAX_PAGES = 10;

export type JulesSessionsCatalogResult = {
  sessions: Session[];
  /** Present when more pages exist beyond what was fetched for the chart window. */
  nextPageToken: string | undefined;
};

/**
 * Strips heavy unused fields from sessions to minimize RSC bundle size.
 */
function mapToLeanSession(s: Session): Session {
  return {
    ...s,
    // Truncate prompt to 120 chars for list/chart usage; full prompt available on detail page.
    prompt: s.prompt.length > 120 ? `${s.prompt.substring(0, 117)}...` : s.prompt,
    // Strip large unused arrays/objects if they exist in the listing
    outputs: s.outputs?.map(o => {
      const pullRequest = o.pullRequest;
      return { pullRequest: pullRequest ? { url: pullRequest.url, title: pullRequest.title || "", description: pullRequest.description || "" } : undefined };
    }),
  };
}

/**
 * Fetches enough `listSessions` pages so the last 7 local-calendar days are
 * covered for the dashboard chart. Stops early when the API returns sessions
 * older than the chart window (assumes newest-first ordering, typical for list APIs).
 */
export async function fetchSessionsForDashboardCatalog(
  client: JulesClient,
  now: Date = new Date()
): Promise<JulesSessionsCatalogResult> {
  const { windowStartIso } = getSessionChartWindowBounds(now);
  const acc: Session[] = [];
  let pageToken: string | undefined;
  let lastNextPageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const { sessions, nextPageToken } = await client.listSessions(PAGE_SIZE, pageToken);
    lastNextPageToken = nextPageToken;
    acc.push(...sessions.map(mapToLeanSession));
    if (!nextPageToken) break;
    const oldestOnPage = sessions[sessions.length - 1];
    if (oldestOnPage?.createTime < windowStartIso) break;
    pageToken = nextPageToken;
  }

  return { sessions: acc, nextPageToken: lastNextPageToken };
}
