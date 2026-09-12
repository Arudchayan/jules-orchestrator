"use client";

import { useRef } from "react";
import { ExternalLink, MessageSquare, UserCheck } from "lucide-react";

import { SessionStatus } from "@/components/session-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Session } from "@/lib/jules-api";
import { INBOX_COLUMN_META, type InboxCard } from "@/modules/inbox";

import { getRepoLabelForSession } from "../../sessions/components/sessions-get-repo-label";

export const INBOX_COLUMN_LABEL_MAP: Record<string, string> = Object.fromEntries(
  INBOX_COLUMN_META.map((c) => [c.id, c.label]),
);

export function canBulkReply(session: Pick<Session, "state">): boolean {
  return session.state === "AWAITING_USER_FEEDBACK" || session.state === "AWAITING_PLAN_APPROVAL";
}

export function sessionTitle(card: InboxCard): string {
  return card.session.title?.trim() || `Session ${card.id}`;
}

export function repoLabelForCard(card: InboxCard): string {
  return getRepoLabelForSession(card.session);
}

export function InboxCardRow({
  card,
  dateFormatter,
  selected,
  selectable,
  active,
  onToggleSelected,
  onOpen,
  onReply,
  onOpenJules,
  onClaim,
  onPrefetch,
  claimedBy,
}: {
  card: InboxCard;
  dateFormatter: Intl.DateTimeFormat;
  selected: boolean;
  selectable: boolean;
  active?: boolean;
  onToggleSelected: (checked: boolean) => void;
  onOpen: () => void;
  onReply: () => void;
  onOpenJules: () => void;
  onClaim: () => void;
  onPrefetch: () => void;
  claimedBy?: string;
}) {
  const title = sessionTitle(card);
  const touchStartX = useRef<number | null>(null);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${title}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          onOpen();
        } else if (event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const startX = touchStartX.current;
        touchStartX.current = null;
        if (startX === null) return;
        const deltaX = (event.changedTouches[0]?.clientX ?? startX) - startX;
        if (Math.abs(deltaX) < 64) return;
        event.stopPropagation();
        if (deltaX < 0 && selectable) {
          onReply();
        } else if (deltaX > 0 && card.session.url) {
          onOpenJules();
          window.open(card.session.url, "_blank", "noopener,noreferrer");
        }
      }}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      className={`group grid cursor-pointer touch-pan-y gap-3 rounded-2xl border border-border/70 bg-background/82 p-4 shadow-token-sm card-hover-lift hover:bg-muted/35 md:grid-cols-[auto_minmax(0,1fr)_auto] ${
        card.isFailed
          ? "border-l-2 border-l-destructive"
          : card.isStuck
            ? "border-l-2 border-l-warning"
            : ""
      }${active ? " ring-2 ring-primary/70" : ""}`}
      data-mobile-swipe-actions="reply-open-jules"
      data-keyboard-active={active ? "true" : undefined}
    >
      <div className="flex items-start gap-3">
        {selectable ? (
          <input
            type="checkbox"
            aria-label={`Select ${title}`}
            checked={selected}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onToggleSelected(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border"
          />
        ) : (
          <span className="mt-1 h-4 w-4" aria-hidden />
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
            {card.isFailed ? (
              <Badge variant="destructive" className="rounded-full">
                Failed
              </Badge>
            ) : null}
            {card.hasPullRequest ? (
              <Badge variant="outline" className="rounded-full border-primary/30 text-primary">
                PR
              </Badge>
            ) : null}
            {card.isStuck ? (
              <Badge variant="outline" className="rounded-full border-amber-400/70 text-amber-700 dark:text-amber-300">
                Stuck
              </Badge>
            ) : null}
            {claimedBy ? (
              <Badge variant="outline" className="rounded-full border-emerald-400/70 text-emerald-700 dark:text-emerald-300">
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {claimedBy}
              </Badge>
            ) : null}
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{card.session.prompt}</p>
          <p className="text-[11px] text-muted-foreground md:hidden">
            Swipe left to reply; swipe right to open Jules.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:items-end">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:justify-end">
          <SessionStatus state={card.session.state} />
          <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
            {INBOX_COLUMN_LABEL_MAP[card.column]}
          </span>
          <span className="rounded-full border border-border/70 bg-muted/45 px-2.5 py-1">
            {repoLabelForCard(card)}
          </span>
          <span>{dateFormatter.format(card.updatedAtMs)}</span>
        </div>
        <div className="flex flex-wrap gap-2 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          {selectable ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 rounded-lg px-2.5 text-xs"
              aria-label={`Reply to ${title}`}
              onClick={(event) => {
                event.stopPropagation();
                onReply();
              }}
            >
              <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
              Reply
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-lg px-2.5 text-xs"
            aria-label={`Open ${title} details`}
            onClick={(event) => {
              event.stopPropagation();
              onOpen();
            }}
          >
            Open
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-lg px-2.5 text-xs"
            aria-label={`Claim ${title}`}
            onClick={(event) => {
              event.stopPropagation();
              onClaim();
            }}
          >
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            Claim
          </Button>
          <a
            href={card.session.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-medium shadow-sm transition-colors hover:bg-muted"
            aria-label={`Open ${title} in Jules`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenJules();
            }}
          >
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
            Open Jules
          </a>
        </div>
      </div>
    </div>
  );
}
