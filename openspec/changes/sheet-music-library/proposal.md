## Why

Sheet music can only live on a track. A singer who wants to sight-read, check a part at the piano or keep a score for later has to have a track first, and there is no place that lists all the sheet music in the library.

The user asked (2026-12-30): "explore, plan and implement support saving and opening sheet music without a track playing but with support to showing piano keys along it as well as pitch detection. Sheet music attached to tracks can then be given the option to copy to the library. A dedicated library should be added where sheet music in the library can be shown alongside sheet music only attached to tracks (not saved as library files)".

## What Changes

- Sheet music becomes a library file of its own: saved with a name and a link (Google Drive or web), filed in folders, moved, renamed and removed like any other file, and included in backups and shared folders.
- The Library gets a `Sheet music` view. It lists saved sheet music first, then sheet music that is only on tracks or composites. Each file shows once.
- `Copy to library` on any sheet music of a track or composite, from the new view and from the `Sheet music` sheet.
- Opening saved sheet music shows the viewer that tracks use, with no track. While nothing is loaded to play, the disabled play button is replaced by `Pitch detection` and `Piano` buttons.
- `Add sheet music` in the `Sheet music` view and in the Files create menu, with the same sources as on a track.
- `Keep offline` for saved sheet music.

## Capabilities

### New Capabilities

- `sheet-music-library`: sheet music saved as library files, the `Sheet music` view, copying from a track, and opening without a track.

### Modified Capabilities

- `track-sheet-music`: the viewer's play control gives way to practice buttons while nothing is loaded; the manager's row menu offers `Copy to library`.

## Impact

- `audio-library-models`: a saved sheet music record, the `sheet-music` entity kind, a new list in the library bundle.
- `audio-library-runtime`: the stored collection, the file tree sync and guards, the bundle builder, import planner and executor, replace and its recovery.
- `mobile-rehearsal-player`: `library/sheet-music/` (library view, host, viewer toolbar), the Files rows and menus, the view switcher, offline keeping.
- `src/config/agent-docs/`: the app's description and the library file format. Pull requests 192 and 193 change the same source, so this comes after them.
- The browser build only for the viewer, piano and pitch detection, as today.
