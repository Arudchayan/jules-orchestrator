import { useCallback, useEffect, useRef, useState } from "react";

type UseInboxKeyboardInput = {
  enabled: boolean;
  cardIds: string[];
  dialogOpen: boolean;
  onOpenCard: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onClearSelection: () => void;
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Keyboard triage for the inbox list: j/k or arrows move the active card,
 * Enter opens it, x toggles its bulk-reply checkbox, Escape clears selection.
 * Ignored while the bulk dialog is open or while typing.
 */
export function useInboxKeyboard({
  enabled,
  cardIds,
  dialogOpen,
  onOpenCard,
  onToggleSelect,
  onClearSelection,
}: UseInboxKeyboardInput) {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);

  useEffect(() => {
    activeRef.current = activeCardId;
  }, [activeCardId]);

  useEffect(() => {
    setActiveCardId((current) => (current && cardIds.includes(current) ? current : null));
  }, [cardIds]);

  const move = useCallback(
    (direction: 1 | -1) => {
      setActiveCardId((current) => {
        if (cardIds.length === 0) return null;
        const index = current ? cardIds.indexOf(current) : -1;
        if (index === -1) return cardIds[direction === 1 ? 0 : cardIds.length - 1] ?? null;
        const next = Math.min(Math.max(index + direction, 0), cardIds.length - 1);
        return cardIds[next] ?? null;
      });
    },
    [cardIds],
  );

  useEffect(() => {
    if (!enabled || dialogOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.key) {
        case "ArrowDown":
        case "j":
          event.preventDefault();
          move(1);
          break;
        case "ArrowUp":
        case "k":
          event.preventDefault();
          move(-1);
          break;
        case "Enter":
          // Row buttons handle their own Enter key; avoid double-open.
          if (
            event.target instanceof HTMLElement &&
            event.target.getAttribute("role") === "button"
          ) {
            return;
          }
          if (activeRef.current) onOpenCard(activeRef.current);
          break;
        case "x":
          if (activeRef.current) onToggleSelect(activeRef.current);
          break;
        case "Escape":
          onClearSelection();
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, dialogOpen, move, onOpenCard, onToggleSelect, onClearSelection]);

  return { activeCardId, setActiveCardId };
}
