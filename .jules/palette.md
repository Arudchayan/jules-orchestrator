## 2024-05-23 - Replacing Native Confirm with Modals
**Learning:** Native `window.confirm()` provides a poor, unstyled experience and breaks the application's visual flow. Replacing it with the existing `Modal` component improves consistency and accessibility.
**Action:** Always check for `window.confirm` or `alert` usage in interactive components and replace them with `Modal` or `Toast` patterns.
