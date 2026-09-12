"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import type { InboxCard } from "@/modules/inbox";

import { InboxCardRow, canBulkReply } from "./inbox-card-row";
import type { InboxBoardHandlers } from "./inbox-kanban-column";

export function InboxList({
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
  cards: InboxCard[];
  dateFormatter: Intl.DateTimeFormat;
} & InboxBoardHandlers) {
  const parentRef = useRef<HTMLDivElement>(null);
  const shouldVirtualize = cards.length > 100;
  const rowVirtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 116,
    overscan: 8,
    enabled: shouldVirtualize,
  });

  const renderRow = (card: InboxCard) => (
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

  if (!shouldVirtualize) {
    return (
      <div className="space-y-3 rounded-[1.75rem] border border-border/70 bg-card/85 p-3 shadow-token-sm">
        {cards.map(renderRow)}
      </div>
    );
  }

  return (
    <div
      ref={parentRef}
      className="h-[70vh] overflow-auto rounded-[1.75rem] border border-border/70 bg-card/85 p-3 shadow-token-sm"
      data-virtualized="true"
    >
      <div
        className="relative"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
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
              {renderRow(card)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
