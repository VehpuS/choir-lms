## Context

The Library screen is one `ScrollView` (`src/app/screens/library/index.tsx`) under a fixed `LibraryScreenHeader`. The `Files` view renders deep inside it (`SavedRehearsalLibrarySection` → `SavedRehearsalLibraryFilesView`), so `ScrollView`'s `stickyHeaderIndices` (direct children only) cannot reach its header, and CSS `position: sticky` exists on web only. The app ships on native (new architecture) and web, so the pinning has to work in both from the same code.

## Decisions

1. **A screen-level host and an in-list slot.** The Files view wraps the header row and selection bar in `StickyHeaderSlot`. The Library screen renders `StickyHeaderHost` at the end of `LibraryScreenHeader`, between the fixed header and the `ScrollView`: a zero-height anchor whose pinned strip is absolutely positioned over the `ScrollView`'s top edge, so the screen's layout does not change. `useLibraryScreenScrollCoordination` feeds `useStickyHeaderTracking` the `ScrollView`'s scroll, layout and content size. They share a small external store (the same pattern as the pinned bulk-action bar in `library/selection/pinned-bulk-bar-store.ts`), so neither re-renders the other's tree.
2. **Pinned when the slot's top passes the viewport's top.** The host keeps the slot's top in content coordinates (`slotWindowY - viewportTopInWindow + scrollOffset`, from `measureInWindow`), refreshed when the slot lays out, the content size changes or the viewport lays out. On every scroll event it compares the offset with that top (`resolveStickyHeaderPinned`, a pure function with specs) and only updates state when the answer changes.
3. **Move, don't copy.** While pinned, the slot keeps its own height as an empty placeholder (so the list does not jump) and the host renders the controls. Only one copy is mounted, so labels like `Select all` stay unique for screen readers, keyboard focus and the browser tests.
4. **What pins.** The folder header row (it holds the select control and back, which are both useful mid scroll) and the selection bar while selecting. The breadcrumb path stays in the list, to keep the pinned strip to at most two rows on a phone.
5. **Look.** The pinned strip takes the page background with a hairline under it, so rows scrolling beneath read as passing under it.

## Follow-ups (not in this change)

- The same slot could pin the selection controls in the Tracks, Loops, Playlists, playlist detail, tag detail and `Recordings` views; not asked for yet.
