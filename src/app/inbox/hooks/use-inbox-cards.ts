import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useJulesSessionsCatalog } from "@/hooks/use-jules-sessions-catalog";
import type { JulesClient, Session } from "@/lib/jules-api";
import { sortInboxCards, type InboxCard } from "@/modules/inbox";
import { INBOX_CARD_QUERY_POLICY } from "@/modules/inbox/query-policy";
import type { TelemetryInboxCard } from "@/modules/telemetry/types";

export const INBOX_CARDS_QUERY_KEY = ["inbox", "cards"] as const;

export const INBOX_CARDS_PAGE_LIMIT = 50;

export type InboxCardsResponse = {
  ok: boolean;
  configured: boolean;
  snapshotAvailable: boolean;
  cards: TelemetryInboxCard[];
  nextCursor?: string | null;
};

const SESSION_STATES = [
  "STATE_UNSPECIFIED",
  "QUEUED",
  "PLANNING",
  "AWAITING_PLAN_APPROVAL",
  "AWAITING_USER_FEEDBACK",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "FAILED",
] as const;

function isSessionState(value: string): value is Session["state"] {
  return SESSION_STATES.includes(value as Session["state"]);
}

function dateStringFromMs(value: number): string {
  return value > 0 ? new Date(value).toISOString() : new Date(0).toISOString();
}

function sessionFromTelemetryCard(card: TelemetryInboxCard): Session {
  const updateTime = dateStringFromMs(card.updatedAtMs);
  return {
    id: card.id,
    name: `sessions/${card.id}`,
    title: card.title,
    prompt: card.prompt,
    state: isSessionState(card.state) ? card.state : "STATE_UNSPECIFIED",
    url: card.url ?? `/sessions/${card.id}`,
    createTime: updateTime,
    updateTime,
    sourceContext: card.source ? { source: card.source } : undefined,
  };
}

export function inboxCardFromTelemetry(card: TelemetryInboxCard): InboxCard {
  return {
    id: card.id,
    session: sessionFromTelemetryCard(card),
    column: card.column,
    hasPullRequest: card.hasPullRequest,
    isFailed: card.isFailed,
    isStuck: card.isStuck,
    triageScore: card.triageScore,
    updatedAtMs: card.updatedAtMs,
  };
}

export async function fetchInboxCards(cursor?: string | null): Promise<InboxCardsResponse> {
  const params = new URLSearchParams({ limit: String(INBOX_CARDS_PAGE_LIMIT) });
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`/api/inbox/cards?${params.toString()}`);
  if (!response.ok) {
    throw new Error("Failed to fetch inbox snapshot cards");
  }
  return response.json() as Promise<InboxCardsResponse>;
}

/**
 * Snapshot-first inbox cards: prefers persisted Jules snapshots, falls back
 * to the live Jules sessions catalog, and appends paginated snapshot pages.
 */
export function useInboxCards(input: {
  hasConfiguredApiKey: boolean;
  client: JulesClient | null;
}) {
  const { hasConfiguredApiKey, client } = input;
  const snapshotCardsQuery = useQuery({
    queryKey: INBOX_CARDS_QUERY_KEY,
    queryFn: () => fetchInboxCards(),
    enabled: hasConfiguredApiKey,
    ...INBOX_CARD_QUERY_POLICY,
  });
  const hasSnapshotCards = Boolean(
    snapshotCardsQuery.data?.snapshotAvailable && snapshotCardsQuery.data.cards.length > 0,
  );
  const liveCatalogEnabled = hasConfiguredApiKey && !hasSnapshotCards;
  const {
    data,
    isLoading: isLiveLoading,
    isError,
    error,
    refetch,
  } = useJulesSessionsCatalog(client, {
    enabled: liveCatalogEnabled,
    ...INBOX_CARD_QUERY_POLICY,
  });

  const [extraPages, setExtraPages] = useState<InboxCardsResponse[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const allSnapshotCards = useMemo(() => {
    const seen = new Map<string, TelemetryInboxCard>();
    const pages = snapshotCardsQuery.data ? [snapshotCardsQuery.data, ...extraPages] : extraPages;
    for (const page of pages) {
      for (const card of page?.cards ?? []) {
        if (!seen.has(card.id)) seen.set(card.id, card);
      }
    }
    return [...seen.values()];
  }, [snapshotCardsQuery.data, extraPages]);

  const snapshotNextCursor =
    extraPages.length > 0
      ? (extraPages[extraPages.length - 1]?.nextCursor ?? null)
      : (snapshotCardsQuery.data?.nextCursor ?? null);

  const fetchNextPage = useCallback(async () => {
    const cursor =
      extraPages.length > 0
        ? extraPages[extraPages.length - 1]?.nextCursor
        : snapshotCardsQuery.data?.nextCursor;
    if (!cursor || isLoadingMore) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const next = await fetchInboxCards(cursor);
      setExtraPages((prev) => [...prev, next]);
    } catch (fetchError) {
      setLoadMoreError(
        fetchError instanceof Error ? fetchError.message : "Unable to load more sessions.",
      );
    } finally {
      setIsLoadingMore(false);
    }
  }, [extraPages, snapshotCardsQuery.data?.nextCursor, isLoadingMore]);

  useEffect(() => {
    setExtraPages([]);
    setLoadMoreError(null);
  }, [snapshotCardsQuery.dataUpdatedAt]);

  const cards: InboxCard[] = useMemo(() => {
    if (hasSnapshotCards) {
      return allSnapshotCards
        .map(inboxCardFromTelemetry)
        .sort((a, b) => {
          const scoreDelta = (b.triageScore ?? 0) - (a.triageScore ?? 0);
          if (scoreDelta !== 0) return scoreDelta;
          const timeDelta = b.updatedAtMs - a.updatedAtMs;
          if (timeDelta !== 0) return timeDelta;
          return a.id.localeCompare(b.id);
        });
    }

    return sortInboxCards(data?.sessions ?? []);
  }, [data?.sessions, hasSnapshotCards, allSnapshotCards]);

  const isLoading =
    cards.length === 0 && (snapshotCardsQuery.isLoading || (!hasSnapshotCards && isLiveLoading));

  return {
    cards,
    isLoading,
    isError,
    error,
    refetch,
    hasSnapshotCards,
    allSnapshotCards,
    snapshotNextCursor,
    fetchNextPage,
    isLoadingMore,
    loadMoreError,
    resetExtraPages: () => setExtraPages([]),
  };
}
