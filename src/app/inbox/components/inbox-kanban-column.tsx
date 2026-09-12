"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import { Badge } from "@/components/ui/badge";
import { INBOX_COLUMN_META, type InboxCard } from "@/modules/inbox";

import { InboxCardRow, canBulkReply } from "./inbox-card-row";

export type InboxBoardHandlers = {
  selectedIds: Set<string>;
  onToggleSelected: (id: string, checked: boolean) => void;
  onOpenCard: (id: string) => void;
  onReplyCard: (id: string) => void;
  onOpenJulesCard: (id: string) => void;
  onClaimCard: (id: string) => void;
  onPrefetchCard: (id: string) => void;
  claimedByById: Record<string, string>;
  activeCardId?: string | null;
};

export function InboxKanbanColumn({
  column,
  cards,
  dateFormatter,
  selectedIds,
  onToggleSelected,
  onOpenCard,
  onReplyCard,
  onOpenJulesCard,
  onClaimCard,
  onPrefetchCard,
  claimedByById,
  activeCardId,
}: {
  column: (typeof INBOX_COLUMN_META)[number];
  cards: InboxCard[];
  dateFormatter: Intl.DateTimeFormat;
} & InboxBoardHandlers) {
  const parentRef = useRef<HTMLDivElement>(null);
  const shouldVirtualize = cards.length > 50;
  const rowVirtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 148,
    overscan: 6,
    enabled: shouldVirtualize,
  });

  const renderCard = (card: InboxCard) => (
    <InboxCardRow
      key={card.id}
      card={card}
      dateFormatter={dateFormatter}
      selected={selectedIds.has(card.id)}
      selectable={canBulkReply(card.session)}
      active={activeCardId === card.id}
      onToggleSelected={(checked) => onToggleSelected(card.id, checked)}
      onOpen={() => onOpenCard(card.id)}
      onReply={() => onReplyCard(card.id)}
      onOpenJules={() => onOpenJulesCard(card.id)}
      onClaim={() => onClaimCard(card.id)}
      onPrefetch={() => onPrefetchCard(card.id)}
      claimedBy={claimedByById[card.id]}
    />
  );

  return (
    <section className="min-w-0 rounded-[1.5rem] border border-border/70 bg-card/80 p-3 shadow-token-sm">
      <div className="mb-3 flex items-start justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-semibold">{column.label}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{column.description}</p>
        </div>
        <Badge variant="secondary" className="rounded-full">
          {cards.length}
        </Badge>
      </div>

      <div
        ref={parentRef}
        className={shouldVirtualize ? "max-h-[70vh] overflow-auto" : "space-y-3"}
        data-virtualized={shouldVirtualize ? "true" : undefined}
      >
        {cards.length > 0 ? (
          shouldVirtualize ? (
            <div className="relative" style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const card = cards[virtualRow.index];
                if (!card) return null;
                return (
                  <div
                    key={card.id}
                    className="absolute left-0 w-full"
                    style={{
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    {renderCard(card)}
                  </div>
                );
              })}
            </div>
          ) : (
            cards.map(renderCard)
          )
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 bg-muted/15 p-4 text-center text-xs text-muted-foreground">
            No sessions
          </div>
        )}
      </div>
    </section>
  );
}
