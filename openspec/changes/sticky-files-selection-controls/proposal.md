## Why

In the Library `Files` view the select control (the checklist icon in the folder header) and, while selecting, the selection bar (count, `Select all`, `Cancel`) sit at the top of the list and scroll away with it. To start selecting, or to use `Select all` or `Cancel`, part way down a long folder the user has to scroll back to the top first.

The user asked (2026-12-21) that the Files view's selection controls stay fixed to the top, so a selection can start mid scroll without going back up.

## What Changes

- In the `Files` view, the folder header row (back, folder name, and the select control) and, while selecting, the selection bar stay pinned to the top of the Library's scrolling area once the list scrolls past them, on phone and desktop. They sit just under the Library header and over the list.
- While the list is scrolled back to the top, they sit in their usual place, unchanged.
- The controls are moved, not copied: only one select control and one selection bar exist at a time, so assistive technology and keyboard focus see one of each.
- The breadcrumb path, search, filters and the view switcher scroll as before.

## Capabilities

### Modified Capabilities

- `multi-selection`: the Files view's select control and selection bar stay in reach while scrolling.

## Impact

- New shared `src/app/components/sticky-header/` (store, host and slot) for a header that pins under a screen's top while its owner scrolls deeper in the screen's `ScrollView`.
- `src/app/screens/library/library-screen-header.tsx` hosts it just above the Library `ScrollView`, and `use-library-screen-scroll-coordination.ts` feeds it scroll and layout.
- `src/app/library/components/saved-rehearsal-library-section/files-view.tsx` wraps its header row and selection bar in the slot.
- A browser scenario that scrolls a long Files folder and checks the controls stay visible and work.
