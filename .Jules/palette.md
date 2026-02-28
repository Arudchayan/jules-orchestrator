## 2026-02-02 - Custom Radio Buttons & Focus Visibility
**Learning:** Custom radio buttons (using `sr-only` inputs inside a label) often lose keyboard focus visibility. The container needs explicit focus styles triggered by the child input's focus state.
**Action:** Use Tailwind's `has-[:focus-visible]:ring-2` on the container to restore focus indicators for keyboard users.

## 2025-10-26 - Accessible Names for Icon-Only Buttons
**Learning:** Collapsible triggers and other interactive elements that rely solely on icons often lack accessible names, making them invisible to screen readers.
**Action:** Always verify `aria-label` is present on icon-only buttons, especially when nested in complex components like `CollapsibleTrigger`.

## 2026-02-02 - Action Buttons in Flex Layouts and Hover-Only Interactions
**Learning:** Placing multiple action buttons in a tight horizontal flex row (`flex gap-2`) inevitably leads to UI truncation or squished tap targets on small mobile screens. Also, hiding actions behind `group-hover:opacity-100` makes them inaccessible on touch devices since there's no hover state.
**Action:** Always use responsive flex layouts (`flex-col sm:flex-row`, `flex-wrap`) for button groups, ensure buttons have a minimum 44px tap target on mobile (e.g., `h-11 sm:h-9`), and make hover-only interactions explicitly visible on mobile (`opacity-100 sm:opacity-0 sm:group-hover:opacity-100`).
