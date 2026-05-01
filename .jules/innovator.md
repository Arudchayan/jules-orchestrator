2025-04-30 — Add ThemeToggle Component to AppHeader
Opportunity: Discovered a usability gap where users navigating the app must access the Command Menu or dig into Settings to toggle the theme. Adding a quick toggle directly in the AppHeader significantly reduces friction for theme switching.
Learning: Leveraging `useAppStore` makes it straightforward to build stateless but deeply integrated UI controls. It was easy to implement an inline theme cycler due to Next.js' AppRouter and Zustand state consistency.
Prevention: To prevent UI clutter, I carefully positioned the new button alongside the Quick Search button, ensuring that it remains accessible without crowding other breadcrumbs or the sidebar layout.

2024-05-18 — Prevent unintended shortcut execution while typing
Opportunity: Global keyboard shortcuts (Cmd+K, Cmd+B, Undo/Redo) were triggering while users typed in input fields or textareas, causing disruptive UX.
Learning: When implementing global `keydown` event listeners in a React application with form fields, it is necessary to check `document.activeElement` to see if the user is currently focused on an editable element before processing the shortcut.
Prevention: Created a utility function `isTypingInInput` in `src/lib/utils.ts` to centralize this check. All future global shortcut listeners should use this utility before calling `e.preventDefault()` or executing actions.
