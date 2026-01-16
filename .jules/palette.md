## 2024-05-22 - Icon-Only Buttons Accessibility Gap
**Learning:** Found a consistent pattern of icon-only buttons (Back, Delete, Close) relying solely on visual cues (icons) without accessible names. This was prevalent in page headers and toast notifications.
**Action:** When creating new pages or components with icon buttons, always verify `aria-label` is present. Added labels to 5 key navigation/action points to fix this.
