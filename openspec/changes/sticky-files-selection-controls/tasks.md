## 1. Sticky header

- [x] 1.1 `src/app/components/sticky-header/`: store, `resolveStickyHeaderPinned` with specs, `StickyHeaderHost` and `StickyHeaderSlot`
  - Specs for the model, the store, and the slot and host together (moved not copied, withdrawn on unmount).
- [x] 1.2 Library screen hosts it over its `ScrollView` and feeds it scroll offset, content size and viewport layout
  - Host at the end of `LibraryScreenHeader`; tracking inside `useLibraryScreenScrollCoordination`.
- [x] 1.3 Files view wraps its header row and selection bar in the slot
  - Inline: header row, breadcrumbs, selection bar. Pinned: header row and selection bar.

## 2. Verify

- [x] 2.1 Browser scenario: scroll a long Files folder, the select control stays visible, selecting mid scroll works, `Select all` and `Cancel` work from the pinned bar, scrolling back up returns the controls to their place; phone and desktop widths
  - `library-files-sticky-selection.scenario.ts`; this cloud session has no Playwright browser, so CI's `browser` job runs it.
- [ ] 2.2 Run `lint`, `test`, `typecheck` for `mobile-rehearsal-player` and the browser scenario
