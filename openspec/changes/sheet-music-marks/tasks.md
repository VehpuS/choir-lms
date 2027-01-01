# Tasks: marks on sheet music

Each section is a batch: validated and committed on its own. Nothing starts before 0.1.

## 0. Agree

- [x] 0.1 Moshe approves the mock and the plan (2027-01-01: "Build it")

## 1. The marks themselves

- [ ] 1.1 Models: mark types, tolerant parser with limits, add, edit, move, scale, duplicate, erase and clear, the undo history, stroke thinning; with specs
- [ ] 1.2 The marks store: IndexedDB, one record per file, a memory store for specs, a failed save reported; with specs

## 2. Where a mark sits

- [ ] 2.1 Score position map: bar and fraction, staff bands, hidden parts, runs of a long score; with specs
- [ ] 2.2 PDF position map in every layout and zoom; with specs
- [ ] 2.3 The marks layer over both renderers, redrawn when the layout changes; comment pins open while reading

## 3. Annotating

- [ ] 3.1 The `Annotate` button, the tools, preset colors, the color picker and the width slider, each remembered per tool; upright, on its side and desktop
- [ ] 3.2 Pen and highlighter: one finger draws, two scroll, stylus rule
- [ ] 3.3 Text and comments: add, edit, remove
- [ ] 3.4 `Select`: frame and handle, move with re-anchoring to a staff or page, resize, color and size of the selected mark, edit, duplicate, delete, keyboard; with specs
- [ ] 3.5 Eraser, undo and redo, hide while reading, remove all
- [ ] 3.6 Browser scenarios: mark a MusicXML score, zoom, hide and show its part, reopen; move a mark to another staff, resize and recolor it, undo; mark a PDF, change the layout; same marks from a track and from the library

## 4. Library and tracks

- [ ] 4.1 `From your library` when adding sheet music to a track or composite (`sheet-music-library` F.1)
- [ ] 4.2 `Add to tracks` and `Add to other tracks`, several at once, with the limit and the ones that have it; with specs
- [ ] 4.3 Browser scenario: add a library score to two tracks, open it from one

## 5. Backup and sharing

- [ ] 5.1 Bundle: `sheetMusicMarks`, parser with drop counts, builder, import and replace; with specs, one with a bundle that has no such list
- [ ] 5.2 The share choice with its counts, and marks in the import preview; browser scenario

## 6. Finish

- [ ] 6.1 README, `docs/design-context.md`, the agent-facing pages from `content.ts`; the privacy page pointed out to Moshe
- [ ] 6.2 Lint, tests, typechecks, browser tests
- [ ] 6.3 Moshe tries it on his phone after the deploy: finger drawing, two-finger scrolling, moving and resizing a mark, a stylus if he has one

## Follow-ups
