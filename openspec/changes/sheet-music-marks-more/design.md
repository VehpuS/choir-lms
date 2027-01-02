## Context

Builds on `sheet-music-marks`: marks are placed in music or on a page, never in pixels, and drawn over both renderers from a position map.

Mock: [sheet-music-marks-more.html](mockups/sheet-music-marks-more.html).

Status: Moshe approved the mock and the plan on 2027-01-02 ("Build it").

## Decisions

1. **One more tool, not five.** Seven 44 px buttons fill a 390 px phone's 350 px row with 7 px between them, so lines and symbols share one button. Its choices sit in the style bar, left of the slider, and it remembers the last one. Below about 340 px of room the row scrolls sideways.
2. **The set is what the user approved**: a straight line, both hairpins, a breath mark and an accent. Others (fermata, tenuto, caesura) fit the same kind and are one drawing each.
3. **Two new kinds.** `line` has two points, a color, a width and a shape (`line`, `crescendo`, `diminuendo`); for a hairpin the width is how far it opens. `symbol` has one place, a size, a color and a name (`breath`, `accent`). They are anchored like the others. An app version that doesn't know them counts them as left out when it reads a library file, which the tolerant parser already does.
4. **Drawing them.** A line or hairpin is dragged from end to end. A line within about 5 degrees of level snaps level, and a hairpin is always level. Dragging right to left gives the same hairpin, not its opposite. A symbol is put down with a tap. A selected line or hairpin has a handle at each end instead of one corner; a symbol keeps the corner.
5. **`Select several` is a switch inside `Select`.** One finger on the score already scrolls there, so dragging a box needs a state of its own. While it is on, one finger draws the box and two scroll, a tap adds or drops a mark, and a tap on empty paper drops all. The button shows how many are selected. A mouse can also add with Shift and a click; Ctrl or Cmd and A takes every mark that shows.
6. **What a group can do**: move, one color for all, duplicate, delete, each one undo step. Size and width stay one mark at a time, since a group mixes strokes, text and pins. The color row shows the highlighter's presets when only highlights are selected and the pen's otherwise.
7. **A moved group keeps its shape on the score it is on.** Every mark moves by the same distance. Each then belongs to the staff or page it landed on, by the same rule as a single mark.
8. **Comments are listed where jumping already lives**: the `Go to` drawer, under the rehearsal marks, and the `Go to page` sheet, above the thumbnails (the mock has them under; a long PDF's grid would push them out of sight). The marks menu opens the same place as `All comments`, with the count. Order is bar, then staff; on a PDF, page, then height. A row shows the text, two lines at most, and its place.
9. **A jump always ends on a pin that shows.** A comment on a hidden part says so in the list, and jumping to it shows the part again. If marks are hidden while reading, they show again. The pin is circled for a moment, without motion where motion is reduced.
10. **The saved copy is made of page pictures**, in a PDF or as one PNG. Each page is drawn on a canvas at 200 dots per inch, and the PDF wraps those pictures in a small writer of our own, so there is no new package. The alternative, `pdf-lib`, would keep a PDF's text searchable and its file smaller, but it needs a font file for every script a mark or comment is typed in, and a second way of drawing each kind of mark. Here the pages come out as they look in the app, in Hebrew as in English. The cost is that text in the copy can't be searched or copied.
11. **A score is laid out again for paper.** On screen it is one sideways strip; the copy is drawn off screen by the same library on A4 pages, in rows, with the parts that show now. Marks are placed from a position map of that layout, where each bar has its own row. A mark that runs across a row's end is drawn in both rows and cut at their edges.
12. **A PDF keeps its own pages**, at their own size, whatever layout is on screen.
13. **Comments can't be tapped on paper**, so they are numbered on the score and written out under it, or on a last page for a PDF. Without that choice, pins are left out. Marks hidden while reading are still in the copy, since that is what it is for.
14. **Saving uses the browser's download**, as recordings do, or the share sheet on a phone that can share files. The file is `<name> with marks.pdf`. Everything happens on the device. The entry is in the marks menu and in the options of a library score.

## Risks

- Paper layout of a long score may be slow or large on a phone. Pages are drawn and released one at a time, with progress and `Cancel`. 5.1 measures it first, on a real long score, before the rest of section 5 is built.
- A picture made from the score's drawing can't use the page's web fonts. Text marks fall back to the system font there, or are drawn straight onto the canvas; 5.1 settles which.
- iPhone Safari limits canvas size. An A4 page at 200 dots per inch is 1654 by 2339, well inside it, but a large-format PDF page has to be scaled down.
