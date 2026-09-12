import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useInboxKeyboard } from "./use-inbox-keyboard";

type KeyboardProps = Parameters<typeof useInboxKeyboard>[0];

function setup(overrides: Partial<KeyboardProps> = {}) {
  const onOpenCard = vi.fn();
  const onToggleSelect = vi.fn();
  const onClearSelection = vi.fn();
  const hook = renderHook((props: KeyboardProps) => useInboxKeyboard(props), {
    initialProps: {
      enabled: true,
      cardIds: ["a", "b", "c"],
      dialogOpen: false,
      onOpenCard,
      onToggleSelect,
      onClearSelection,
      ...overrides,
    },
  });
  return { ...hook, onOpenCard, onToggleSelect, onClearSelection };
}

function press(key: string, target: EventTarget = document.body) {
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

describe("useInboxKeyboard", () => {
  it("moves the active card with j/k and arrows", () => {
    const { result } = setup();

    expect(result.current.activeCardId).toBeNull();
    press("j");
    expect(result.current.activeCardId).toBe("a");
    press("ArrowDown");
    expect(result.current.activeCardId).toBe("b");
    press("k");
    expect(result.current.activeCardId).toBe("a");
    press("ArrowUp");
    expect(result.current.activeCardId).toBe("a");
  });

  it("opens, toggles, and clears with Enter, x, and Escape", () => {
    const { result, onOpenCard, onToggleSelect, onClearSelection } = setup();

    press("j");
    press("Enter");
    expect(onOpenCard).toHaveBeenCalledWith("a");

    press("x");
    expect(onToggleSelect).toHaveBeenCalledWith("a");

    press("Escape");
    expect(onClearSelection).toHaveBeenCalled();
    expect(result.current.activeCardId).toBe("a");
  });

  it("ignores shortcuts while the dialog is open or while typing", () => {
    const dialog = setup({ dialogOpen: true });
    press("j");
    expect(dialog.result.current.activeCardId).toBeNull();
    dialog.unmount();

    const typing = setup();
    const input = document.createElement("input");
    document.body.appendChild(input);
    press("j", input);
    expect(typing.result.current.activeCardId).toBeNull();
    typing.unmount();
    input.remove();
  });

  it("clears the active card when it leaves the list", () => {
    const { result, rerender } = setup({ cardIds: ["a", "b"] });
    press("j");
    expect(result.current.activeCardId).toBe("a");

    rerender({
      enabled: true,
      cardIds: ["c"],
      dialogOpen: false,
      onOpenCard: vi.fn(),
      onToggleSelect: vi.fn(),
      onClearSelection: vi.fn(),
    });
    expect(result.current.activeCardId).toBeNull();
  });
});
