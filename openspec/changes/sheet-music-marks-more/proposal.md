## Why

Marks on sheet music (`sheet-music-marks`) went live on 2027-01-02 with five ideas parked. The user chose four of them the same day: "Address 1-4 - 5 is not something we need for this app at the moment and is unrelated to the scope of this feature to begin with. Manual syncing works with the import / export capabilities."

The four are: straight lines and ready-made symbols, several marks selected at once, a list of comments with a jump to each, and a PDF or picture of the score with its marks.

## What Changes

- A seventh tool, `Lines and symbols`: a straight line, a crescendo and a diminuendo hairpin, a breath mark and an accent, in any color and size.
- `Select several` in `Select`: tap marks or drag a box around them, then move, recolor, duplicate or delete them together.
- `Go to` (a score) and `Go to page` (a PDF) list the comments. Tapping one goes to its bar or page.
- `Save a copy with marks`: a PDF of every page or a picture of the current one, with the comments written out if the user wants them.

## Capabilities

### Modified Capabilities

- `sheet-music-marks`: lines and symbols, several marks at once, the list of comments, the saved copy.

## Impact

- `audio-library-models`: two new mark kinds and their limits, edits on several marks as one undo step.
- `mobile-rehearsal-player`: `library/sheet-music/marks/` (tools, drawing, selection), the `Go to` drawer and the `Go to page` sheet, a new `library/sheet-music/marked-copy/`, the options of a library score.
- `src/config/agent-docs/`: the two kinds in the library file format, the new actions.
- No new package. The browser build only, as marks are.

## Not in this change

- Syncing marks between devices: not needed for now and outside this feature, in the user's words above. A library backup carries them.
