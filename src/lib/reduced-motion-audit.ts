export type MotionAuditItem = {
  surface: string
  selector: string
  reducedMotionFallback: string
}

export const REDUCED_MOTION_AUDIT: readonly MotionAuditItem[] = [
  {
    surface: "Inbox rows",
    selector: ".transition-colors",
    reducedMotionFallback: "Color-only hover/focus; no transform dependency.",
  },
  {
    surface: "Loading spinners",
    selector: ".animate-spin",
    reducedMotionFallback: "Spinner remains descriptive through adjacent loading text.",
  },
  {
    surface: "Session activity reveal",
    selector: "[data-state='open']",
    reducedMotionFallback: "Radix state changes are usable without animation.",
  },
]

export function reducedMotionAuditSummary(items: readonly MotionAuditItem[] = REDUCED_MOTION_AUDIT) {
  return {
    checkedSurfaces: items.length,
    requiresCssOverride: items.filter((item) => item.reducedMotionFallback.toLowerCase().includes("override"))
      .length,
  }
}
