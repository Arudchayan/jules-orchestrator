export const SESSION_OPS_MODULE = "session-ops" as const;

export interface SessionHero {
  id: string;
  title: string;
  description?: string;
  sessionId?: string;
}

export {
  CompletedHero,
  FailedHero,
  NeedsFeedbackHero,
  PlanApprovalHero,
} from "./heroes"
export { KeyboardHelpOverlay } from "./KeyboardHelpOverlay"
export {
  getSessionOpsShortcut,
  isEditableTarget,
  SESSION_OPS_KEYBOARD_SHORTCUTS,
  type SessionOpsShortcut,
  type SessionOpsShortcutAction,
} from "./keyboard-map"
