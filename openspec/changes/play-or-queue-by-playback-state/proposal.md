## Why

Before anything plays there is no queue, so `Play next` and `Add to queue` both just start the item. Offering two actions that do the same thing, next to a play control that also does it, is confusing. Some surfaces already hide the pair while nothing plays (Library row menus), others show it disabled (Recents, recordings), and the bulk-action bars show it disabled with no way to play the selection at all.

The user asked (2026-12-20) that the two mean the same thing when no playback has started: remove them where a play option exists, and add a play option where none exists, such as bulk selection.

## What Changes

- While nothing is playing, menus that already have a play control (the row's play button or a `Play` menu row) leave out `Play next`, `Add to queue` and `Queue playlist` instead of showing them disabled: Recents track, loop, composite and playlist rows, and recording rows in the Recordings panel and the Library `Recordings` view. Library row menus already work this way and stay as they are.
- The Library bulk-action bars (Files, Tracks, Loops, Playlists, playlist detail, tag detail, Library search) and the `Recordings` view's bulk bar offer `Play` on the bar. `Play` starts the selection as a new queue, in display order, after the same playlist and repeat questions the other playback actions ask.
- While nothing is playing, the bulk bars offer no `Play next` or `Add to queue`. While something is playing, they come first in the bar's overflow, so the bar looks the same in both states (the user's choice on 2026-12-20).
- While something is playing, every row menu offers `Play next` and `Add to queue` exactly as today.

## Capabilities

### New Capabilities

- `playback-queue-actions`: when the queue actions are offered, by playback state, and the bulk `Play` action.

### Modified Capabilities

- `mobile-rehearsal-player-quick-wins`: Recents leaves out its queue actions while nothing plays, instead of disabling `Queue playlist`.

## Impact

- `src/app/screens/recents/overflow-actions.ts` and the Recents menus.
- `src/app/library/recording/components/use-recording-row-menu.tsx`, `recordings-bulk-model.ts`, `use-recordings-selection.tsx`.
- `src/app/library/selection/` (bulk action resolution and assembly, `use-bulk-playback-actions`, `bulk-playback-run`, the selection services) and the Library selection hooks that attach handlers.
- Browser scenarios for the bulk bar and the Recents menu.
- The `rehearsal-recording` change's recording-library spec still names the queue actions for recordings; this change narrows when they show.
