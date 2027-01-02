## Context

The viewer draws a PDF as pages and MusicXML or MIDI as one sideways strip. Both lay out again on zoom, on a layout change and when parts are hidden, and a long score is drawn in runs of bars that come and go. A mark therefore can't be stored in pixels.

Mock: [sheet-music-marks.html](mockups/sheet-music-marks.html).

Status: Moshe approved the mock and the plan on 2027-01-01 ("Build it"), after asking for a color picker, a width slider and marks that can be moved and resized.

## Decisions

1. **Marks belong to the file, not to the link.** They are keyed by `sheetMusicLocationKey`, so a score on three tracks and in the library has one set. Name, parts and layout stay per link, as they are. A set per link was the alternative: it lets a soprano and an alto track carry different marks, but a mark made on one track would be missing on the next, and part-bound marks (3) already keep the lines apart.
2. **A mark is one of four kinds**: `pen` and `highlight` (a stroke: points, color, width), `text` (shown on the score) and `comment` (a pin that opens its text). Each has an id and a created time. The color is stored as a value and the width or text size as a number, since both are free choices (6).
3. **On a score, a mark is placed in music, not in pixels.** x is a bar number plus the fraction across that bar; y is in staff-line gaps from the top line of one staff, named by part and staff number. The staff is the nearest one where the stroke starts, and the whole stroke stays with it. So a mark follows zoom and the other parts being hidden, and hides with its own part. A stroke that spans two staves moves with the one it started on.
4. **On a PDF, a mark is placed on a page.** x and y are fractions of the page's width. It holds in every layout and zoom. A stroke that leaves its page is cut at the edge.
5. **Renderers give a position map, marks are drawn above them.** `ScoreRendering` and `PdfRendering` gain `marksMap()` (place to pixel and back) and a layout-changed callback. One SVG layer inside the scrolling content draws all marks from it, for both kinds. For a run of bars that isn't drawn yet, its estimated width is used, and the layer redraws when the run is measured.
6. **Annotating is a mode of the viewer.** `Annotate` sits beside Close, since the toolbar's seven buttons already fill a 390 px phone. In the mode the toolbar becomes the six tools, the header has undo, redo, the marks menu and `Done`, and the piano, pitch detection and zoom controls step aside. Play stays when an item is loaded, so marks can be made while listening. Notes don't sound while annotating.

   **Any color, any width.** The user asked for a picker and a slider (2027-01-01) in place of a fixed palette and two widths. Five presets stay one tap away while rehearsing; the last circle opens the system's color picker (`<input type="color">`), and the picked color stays there. A slider sets the pen's or highlighter's width, or the text's size, beside a live preview on white. Each tool remembers its own choice on the device. A highlight is always see-through, whatever its color. The picker and slider must not be remounted while in use, or iOS closes the picker.

   **Marks can be changed, not only erased.** The user asked to "select, move, resize (if relevant), etc" (2027-01-01). `Select` is the first tool. A tap selects one mark and frames it: dragging it moves it, its corner resizes it in proportion (a stroke's shape, a text's letters; a comment pin has one size), and the color row and slider act on it in place of a tool. `Edit text`, `Duplicate` and `Delete` sit beside the slider. A mark has to be selected before it can be dragged, so a scroll that starts on a mark never moves it. A new text is selected once it is added, ready to be nudged. On a keyboard, arrows nudge, Delete removes and Escape deselects.

   **A moved mark belongs to where it lands.** On a score it takes the nearest staff at the end of the move, by the middle of its frame, and hides with that part from then on; on a PDF it takes the page it was dropped on. Each move, resize, recolor or slider drag is one undo step.

7. **One finger draws, two scroll.** With `Select`, one finger scrolls anywhere but on the selected mark. That is also the way to scroll without a two-finger gesture (WCAG 2.5.1). A PDF still pinches to zoom. Once a stylus has touched the page, touches scroll and only the stylus draws.
8. **The eraser removes whole marks.** A tap or a rub removes every mark it touches, as one undo step. Undo and redo last for the annotating session, and cover `Remove all marks`.
9. **Marks have their own store.** The library lives in browser storage that holds about 5 MB, and freehand strokes could fill it and block every other save. Marks go to their own IndexedDB database, one record per file, like recordings and waveform peaks. Strokes are thinned (Ramer-Douglas-Peucker) and rounded before they are saved. A mark is saved when it is finished; if a save fails, the viewer says so and keeps the marks on screen.
10. **Removing a link keeps the marks.** Removing a score from a track or from the library leaves its marks, since another link may use them and adding the file back should bring them back. `Remove all marks` is the way to delete them.
11. **Backups always carry marks, shares only on request.** A bundle gets an optional `sheetMusicMarks` list for the files it links, and the format stays at version 1. The share sheet has `Include my marks on sheet music`, off, with the counts, next to the recordings choice, and for the same reason: they are personal.
12. **An import adds marks to those already there.** By mark id, so importing twice adds nothing. Restoring a backup in place of the library replaces them.
13. **Attaching copies the link, as `Copy to library` does in reverse**: label, format, parts and layout, under a new id. `Add to tracks` takes several tracks at once. A track that has the file already is shown ticked and unavailable, one at its limit of 10 is unavailable and says so.
14. **Marks don't change the score file.** Nothing is written to Drive except inside a backup or a share.

## Parked

Settled with the user on 2027-01-02:

- Straight lines and symbols, several marks at once, a list of comments, and a PDF or picture with the marks: planned in `sheet-music-marks-more`.
- Marks that sync between devices without a backup: dropped. "Not something we need for this app at the moment", outside this feature, and a library backup carries marks already.

## Risks

- Safari on iPhone: drawing in a scrolling element needs `touch-action: none` and pointer capture together; only his phone shows whether a stroke ever scrolls the page. Browser scenarios run in an emulated phone.
- If the file behind a link changes (bars added, a new edition), marks stay at their bar or page and may sit in the wrong place. The app can't tell.
- The layer must not take taps from the notes, the staff-name peek or PDF double-tap while reading: only comment pins take pointer events then.
