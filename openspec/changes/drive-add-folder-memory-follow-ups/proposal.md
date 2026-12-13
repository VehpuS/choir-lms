## Why

`Add tracks from Drive` in a Files folder stages that folder, and since #122 both a single save and the bulk import review use it, so the tracks land where you started. Other ways into Add do not stage a folder, so what you save from there goes to the library root or the last import destination. This was seen while landing #122 and parked here, as the follow-up rule asks, rather than widened into that fix.

## What Changes

- Find every way into Add from the library and decide, for each, whether it should carry a library folder: `Show in Add` on a track's row menu is the first candidate (it opens the track's Drive folder in Add, but saving another track from there does not file it next to the track you started from).
- Where it should, stage the folder the same way `Add tracks from Drive` does (`stageDriveImportForCurrentFolder`), and cover each flow with a browser scenario like `drive-import-staged-folder`.

## Impact

Not scheduled. Decide the expected folder for each entry point with the user before building, and write design and spec deltas if the behavior changes.
