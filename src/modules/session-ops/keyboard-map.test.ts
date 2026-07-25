import { describe, expect, it } from "vitest"

import {
  getSessionOpsShortcut,
  isEditableTarget,
  SESSION_OPS_KEYBOARD_SHORTCUTS,
} from "./keyboard-map"

describe("session-ops keyboard map", () => {
  it("documents the session detail shortcuts", () => {
    expect(SESSION_OPS_KEYBOARD_SHORTCUTS.map((shortcut) => shortcut.key)).toEqual([
      "?",
      "j",
      "k",
      "a",
      "r",
      "o",
    ])
  })

  it("maps global keys to supported actions", () => {
    expect(getSessionOpsShortcut({ key: "?" })).toBe("toggleHelp")
    expect(getSessionOpsShortcut({ key: "r" })).toBe("focusReply")
    expect(getSessionOpsShortcut({ key: "o" })).toBe("openExternal")
  })

  it("only maps approve when the session is awaiting plan approval", () => {
    expect(getSessionOpsShortcut({ key: "a" })).toBeNull()
    expect(getSessionOpsShortcut({ key: "a" }, { canApprovePlan: true })).toBe("approvePlan")
  })

  it("ignores modifier key chords", () => {
    expect(getSessionOpsShortcut({ key: "?", metaKey: true })).toBeNull()
    expect(getSessionOpsShortcut({ key: "r", ctrlKey: true })).toBeNull()
    expect(getSessionOpsShortcut({ key: "o", altKey: true })).toBeNull()
  })

  it("detects editable targets so typing does not trigger shortcuts", () => {
    const input = document.createElement("input")
    const textarea = document.createElement("textarea")
    const contentEditable = document.createElement("div")
    contentEditable.setAttribute("contenteditable", "true")

    expect(isEditableTarget(input)).toBe(true)
    expect(isEditableTarget(textarea)).toBe(true)
    expect(isEditableTarget(contentEditable)).toBe(true)
    expect(isEditableTarget(document.createElement("button"))).toBe(false)
  })
})
