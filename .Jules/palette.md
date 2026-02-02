## 2026-02-02 - Custom Radio Buttons & Focus Visibility
**Learning:** Custom radio buttons (using `sr-only` inputs inside a label) often lose keyboard focus visibility. The container needs explicit focus styles triggered by the child input's focus state.
**Action:** Use Tailwind's `has-[:focus-visible]:ring-2` on the container to restore focus indicators for keyboard users.
