# Tasks: sheet music library

Each section is a batch: validated and committed on its own. Nothing starts before 0.1.

## 0. Agree

- [x] 0.1 Moshe approves the mock and the plan (2027-01-01: "The mock looks great. Proceed")

## 1. Saved sheet music as a library file

- [x] 1.1 Models: `LibrarySheetMusic`, its parser and edits, the `sheet-music` entity kind; with specs
- [x] 1.2 Runtime: the stored collection, tree sync, file guards, delete and rename; replace and its recovery cover the new collection; with specs
- [x] 1.3 Bundle: builder, parser with drop counts, import plan and executor, folder shares; with specs, one with a bundle that has no such list
- [x] 1.4 Files: rows, folder counts, row menu, move, rename, remove; left out of play, queue and playlist actions; with specs

## 2. Opening without a track

- [x] 2.1 `SheetMusicHost` opens a saved score and writes its part and layout choices back to it; with specs
- [x] 2.2 Viewer toolbar: `Pitch detection` and `Piano` while nothing is loaded, no zoom value in a narrow window, no pitch following for a saved score; with specs
- [x] 2.3 Browser scenario: open a saved MusicXML with nothing playing, play a key, tap a note, sing a note and see it marked; a PDF with both tools; phone upright, phone on its side, desktop

## 3. The Sheet music view

- [x] 3.1 The merged list model: once per file, both sections, composites, search and sort; with specs
- [x] 3.2 The view, its rows and menus, its empty state, and `Sheet music` in the switcher
- [x] 3.3 `Copy to library` from the view and from the `Sheet music` sheet, with the library folder picker
- [x] 3.4 `Add sheet music` in the view and in the Files create menu: Drive, this device, web link
- [x] 3.5 Browser scenario: copy from a track, change the copy, check the track is unchanged; add from a link; remove

## 4. Offline

- [x] 4.1 `Keep offline` for saved sheet music, the offline files list, and release only when no track needs the file; with specs

## 5. Finish

- [x] 5.1 README, `docs/design-context.md`, and the agent-facing pages from `content.ts`, after pull requests 192 and 193
- [ ] 5.2 Lint, tests, typechecks, browser tests
- [ ] 5.3 Moshe tries it on his phone after the deploy

## Follow-ups

- [ ] F.1 `From your library` when adding sheet music to a track or composite
- [ ] F.2 Tags on saved sheet music, and sheet music in Recents
- [x] F.3 Bug: `Save to Drive` in a sheet music row's options has no icon, so it is centred while the other rows are left-aligned (`sheet-music-row.tsx`); verify in the options sheet
- [ ] F.4 The agent tools find and open saved sheet music
- [ ] F.5 The library file page and the Agent Skill say how to write a score on its own (`sheetMusic`); the skill is at its 500-line limit, so the example needs a shorter form first
- [ ] F.6 `Clear all` stops a single track's `Keep offline` too: a saved score's download is stopped, but a track's own (not a folder save) still finishes and stores the file, as before this change
