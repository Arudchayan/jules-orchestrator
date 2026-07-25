export type SessionOpsShortcutAction =
  | "toggleHelp"
  | "focusReply"
  | "approvePlan"
  | "openExternal"

export interface SessionOpsShortcut {
  key: string
  label: string
  description: string
}

export const SESSION_OPS_KEYBOARD_SHORTCUTS: SessionOpsShortcut[] = [
  {
    key: "?",
    label: "Show keyboard help",
    description: "Open or close this shortcut reference.",
  },
  {
    key: "j",
    label: "Next activity",
    description: "Reserved for moving down the activity timeline.",
  },
  {
    key: "k",
    label: "Previous activity",
    description: "Reserved for moving up the activity timeline.",
  },
  {
    key: "a",
    label: "Approve plan",
    description: "Approve the plan when Jules is waiting for plan approval.",
  },
  {
    key: "r",
    label: "Focus reply",
    description: "Move focus to the session reply composer.",
  },
  {
    key: "o",
    label: "Open PR/Jules",
    description: "Open the pull request when present, otherwise open the Jules session.",
  },
]

interface ShortcutContext {
  canApprovePlan?: boolean
}

interface KeyboardEventLike {
  key: string
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
}

function hasModifier(event: KeyboardEventLike) {
  return Boolean(event.altKey || event.ctrlKey || event.metaKey)
}

function normalizeShortcutKey(key: string) {
  return key.length === 1 ? key.toLowerCase() : key
}

export function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false

  const editableElement = target.closest(
    'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
  )

  return Boolean(editableElement)
}

export function getSessionOpsShortcut(
  event: KeyboardEventLike,
  context: ShortcutContext = {},
): SessionOpsShortcutAction | null {
  if (hasModifier(event)) return null

  const key = normalizeShortcutKey(event.key)

  switch (key) {
    case "?":
      return "toggleHelp"
    case "r":
      return "focusReply"
    case "o":
      return "openExternal"
    case "a":
      return context.canApprovePlan ? "approvePlan" : null
    case "j":
    case "k":
      return null
    default:
      return null
  }
}
