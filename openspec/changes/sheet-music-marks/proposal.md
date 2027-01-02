## Why

Singers mark their scores: a breath, a cut-off, a note to watch. The app shows sheet music from the library and from tracks, but nothing can be marked on it, so the marked copy stays on paper.

The user asked (2027-01-01): "Let’s add support for annotating sheet music (highlighting, drawing over, text notes, comments). This should work for both independent files and sheet music that is attached to a track. Let’s also make sure we can make attached tracks into files and attach file sheet music to tracks".

The second half is partly there: `Copy to library` (`sheet-music-library`) turns a track's sheet music into a library file. The other direction was parked there as F.1.

## What Changes

- `Annotate` in the viewer opens a pen, a highlighter, text, comments and an eraser, and `Select` to move, resize, recolor, edit, duplicate or delete a mark, with preset colors and a color picker, a width slider, undo and redo.
- Marks show whenever the file is open, from the library, a track or a composite. They can be hidden while reading and removed all at once.
- Marks belong to the file, so every link to it shows the same ones.
- Backups include marks. A folder share leaves them out unless the user ticks them.
- `Add to tracks` on a library score links it to one or more tracks and composites; `Add to other tracks` does the same from sheet music that is only on a track.
- `From your library` in `Add sheet music` on a track or composite.

## Capabilities

### New Capabilities

- `sheet-music-marks`: marking sheet music, where marks stay, where they are kept, backup and sharing.

### Modified Capabilities

- `sheet-music-library`: a library score can be added to tracks.
- `track-sheet-music`: `From your library` in the add flow.

## Impact

- `audio-library-models`: the mark types, their tolerant parser, edits and undo history, stroke thinning; an optional `sheetMusicMarks` list in the library bundle.
- `audio-library-runtime`: the bundle builder, import planner and executor, replace and its recovery.
- `mobile-rehearsal-player`: `library/sheet-music/marks/` (store, tools, overlay, sheets), a position map from both renderers, the viewer's header and toolbar, the share and import sheets, the track picker.
- `src/config/agent-docs/`: the app's description and the library file format. The privacy page needs a look by the owner: marks are stored on the device and go to his Drive in a backup.
- The browser build only, as the viewer is today.
