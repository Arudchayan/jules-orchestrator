## 2026-02-02 - Custom Radio Buttons & Focus Visibility
**Learning:** Custom radio buttons (using `sr-only` inputs inside a label) often lose keyboard focus visibility. The container needs explicit focus styles triggered by the child input's focus state.
**Action:** Use Tailwind's `has-[:focus-visible]:ring-2` on the container to restore focus indicators for keyboard users.

## 2025-10-26 - Accessible Names for Icon-Only Buttons
**Learning:** Collapsible triggers and other interactive elements that rely solely on icons often lack accessible names, making them invisible to screen readers.
**Action:** Always verify `aria-label` is present on icon-only buttons, especially when nested in complex components like `CollapsibleTrigger`.
