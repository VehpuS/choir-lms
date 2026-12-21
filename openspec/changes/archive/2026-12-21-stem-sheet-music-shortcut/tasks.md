## 1. Design

- [x] 1.1 Settle the open questions in `design.md` with the user (placement, several files, the composite's own sheet music) and update the mock or design notes
  - The user chose the proposed choices on 2026-12-18: the row in its own group under the offset, above `Remove this stem` / `Show original track`; several files open the track's manager list; the composite's own sheet music stays on its `Sheet music` row.

## 2. Build

- [x] 2.1 Model: the stem options model gains the sheet music row (none, one file, several), from the stem's track sources, with specs
  - `resolveStemOptionsModel` takes the owning track's `sheetMusic` (an adjusted track reads its parent's, as the manager does) and returns `sheetMusic: { kind: 'one', label: 'View sheet music', sheetMusicId, fileLabel } | { kind: 'several', label: 'Sheet music (N)', count } | null`; null when the track is gone. Specs in `stem-options-model.spec.ts`.
- [x] 2.2 Request: a `sheet-music-view` saved-item request (track id, source id) handled by `SheetMusicHost`, opening the viewer on that source, with specs
  - `SavedItemRequest` gains `sheetMusicId`. `resolveSheetMusicViewTarget` (`sheet-music/manager/view-request-model.ts`, with specs) picks the viewer, the link outside the app for a format the viewer cannot show, the track's manager when the file is gone, or nothing when the track is gone. `SheetMusicHost` opens the viewer alone (no manager under it) and closing it closes everything.
- [x] 2.3 Sheet and host: show the row, close the stem options sheet and send the request; several files open the track's manager (or the chooser decided in 1.1)
  - `StemSheetMusicRow` (own `MenuGroup`, the file's name as the row's meta for one file; spec in `stem-sheet-music-row.spec.tsx`). Pressing it saves a typed name, closes the stem options sheet, and sends `sheet-music-view` (one file) or `sheet-music` (several) for the stem's track.

## 3. Verify

- [x] 3.1 Browser scenario step: a composite whose stem track has sheet music opens it from the stem options, closes the viewer and finds playback still going
  - In `composites.scenario.ts`: the soprano stem's one score opens in the viewer and closing it shows the Mix panel with the time still counting down; the alto stem's two files open the track's list and `Done` returns to the Mix panel. Tone lengthened to 40 s so the composite is still playing.
- [x] 3.2 Run `lint`, `test`, `typecheck` for `mobile-rehearsal-player` and the browser tests
  - All pass; the browser tests ran in CI on PR 160.
