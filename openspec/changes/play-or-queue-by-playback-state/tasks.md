## 1. Row menus

- [x] 1.1 Recents: leave out `Play next`, `Add to queue` and `Queue playlist` while nothing plays (`overflow-actions.ts`, playlist menu), with specs
  - `getRecentsOverflowActionState` returns only `View in library` while nothing plays; specs in `overflow-actions.spec.ts` and `recent-playlist-menu-actions.spec.ts`.
- [x] 1.2 Recording row menu: leave out `Play next` and `Add to queue` while nothing plays, with specs
  - `getRecordingRowQueueActions` (`recording/recording-row-queue-actions.ts`, with specs) feeds `useRecordingRowMenu`; the menu's `Play` stays.
- [x] 1.3 Confirm the Library row menus (track, loop, composite, Files links) already leave them out, with a spec per resolver
  - They did (`canQueueAsNext`). Added the missing saved-track spec in `drive-library-source-actions.spec.ts`; loop and composite resolvers already had one.

## 2. Bulk Play

- [x] 2.1 Bulk resolution and assembly: `Play` in place of the pair while nothing plays, with specs
  - `resolveBulkActions` takes `canQueue`; a `play` slot expands to the pair while something plays. `assembleBulkActions` no longer disables the pair (`QUEUE_NEEDS_PLAYBACK_REASON` removed).
- [x] 2.2 `useBulkPlaybackActions` and the selection services: run `Play` (choices, expansion, new queue, confirmation), wired in every Library selection surface
  - `LibrarySelectionServices.playItems` calls `toggleItemQueuePlayback`. Confirmation `Playing`, "N items playing in order."
- [x] 2.3 Recordings bulk model and selection: `Play` while nothing plays, with specs
  - `NO_QUEUE_REASON` removed; `Play` and the pair are disabled only when nothing selected can play.

## 3. Verify

- [x] 3.1 Browser scenarios: bulk `Play` from the Tracks view while nothing plays, then the pair while playing; Recents menu without the pair while nothing plays
  - New `play-or-queue.scenario.ts` (Files view). `library-files-bulk.scenario.ts` finds `Add to playlist` on the bar now.
- [ ] 3.2 Run `lint`, `test`, `typecheck` for `mobile-rehearsal-player` and the browser tests
