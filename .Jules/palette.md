## 2024-05-23 - Accessible Form Validation
**Learning:** Users with screen readers often navigate forms by tabbing through inputs. If an input is invalid but only shows an error message below it (without `aria-invalid`), the user might not realize there is an error until they navigate further. Visual cues like red borders are also critical for sighted users to quickly scan for errors.

**Action:** Always programmatically associate error states with form controls. Use the `aria-invalid="true"` attribute on the input itself when it has an error. Additionally, ensure the error message is associated with the input using `aria-describedby` (though `aria-invalid` is the most critical first step for identifying the state). Visually, ensure the error state has high enough contrast (e.g., changing border color). We implemented an `error` prop in our base `Input` and `Textarea` components to handle this consistently.

## 2024-05-24 - Semantic Radio Groups
**Learning:** Using `div`s and `button`s for selection groups (like theme switchers) breaks accessibility expectations. Screen readers treat them as separate buttons rather than a cohesive group where only one option can be selected.
**Action:** Use `<fieldset>` with `<legend>` for the group, and `<input type="radio">` for options. This provides native keyboard navigation (arrow keys) and correct screen reader announcements ("Radio button, 1 of 3"). Visually hide the radio input and style the label to maintain custom design.

## 2024-05-25 - Accessible Loading Indicators
**Learning:** Visual-only loading spinners (SVGs) leave screen reader users in the dark about process status. When a button's content is replaced by a spinner, the button might become "unlabeled" or silence the screen reader.
**Action:** Always add `role="status"` and a meaningful `aria-label` (defaulting to "Loading") to spinner components. This ensures that when they appear, assistive technologies announce the change in state.

## 2024-05-26 - Semantic Checkbox Groups
**Learning:** Groups of checkboxes acting as a single filter or related set of options often lack semantic grouping. Using simple `div`s leaves screen reader users without context when navigating into the group.
**Action:** Use `<fieldset>` to group the related inputs and `<legend>` (can be `sr-only`) to provide the group label. This allows assistive technology to announce the group name when entering (e.g., "Filter by originator, group"). Maintain existing visual layout by resetting fieldset styles (`border-none`, `p-0`, `m-0`).

## 2024-05-27 - Confirmation for Destructive Actions
**Learning:** Immediate deletion of data (like sessions) on button click is a dangerous pattern. Users may accidentally click the wrong button, especially in lists.
**Action:** Implement a confirmation modal for all destructive actions. Ensure the modal clearly states what is being deleted and that it cannot be undone. Use `disabled` states and loading indicators on the confirm button to prevent double-submissions.
