## 1. Design

- [ ] 1.1 Settle the open questions in `design.md` with the user (placement, several files, the composite's own sheet music) and update the mock or design notes

## 2. Build

- [ ] 2.1 Model: the stem options model gains the sheet music row (none, one file, several), from the stem's track sources, with specs
- [ ] 2.2 Request: a `sheet-music-view` saved-item request (track id, source id) handled by `SheetMusicHost`, opening the viewer on that source, with specs
- [ ] 2.3 Sheet and host: show the row, close the stem options sheet and send the request; several files open the track's manager (or the chooser decided in 1.1)

## 3. Verify

- [ ] 3.1 Browser scenario step: a composite whose stem track has sheet music opens it from the stem options, closes the viewer and finds playback still going
- [ ] 3.2 Run `lint`, `test`, `typecheck` for `mobile-rehearsal-player` and the browser tests
