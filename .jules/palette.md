## 2024-05-23 - Replacing Native Confirm with Modals
**Learning:** Native `window.confirm()` provides a poor, unstyled experience and breaks the application's visual flow. Replacing it with the existing `Modal` component improves consistency and accessibility.
**Action:** Always check for `window.confirm` or `alert` usage in interactive components and replace them with `Modal` or `Toast` patterns.

## 2024-05-24 - Workflow Delete Confirmation & A11y
**Learning:** Destructive actions like deleting workflows lacked confirmation, leading to potential data loss. Also, icon-only buttons (Trash, Settings, Play) consistently lacked `aria-label` attributes, making them inaccessible to screen readers.
**Action:** Implemented `Dialog` for confirmation (preferred over `Modal` wrapper for footer control) and systematically added `aria-label` to all icon-only buttons. Future components should enforce this pattern.
