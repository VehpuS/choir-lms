## 1. Design with the user

- [x] 1.1 Explore and record the entry points (composite menu, Recordings list, Mix panel), the default stem name and whether the stem is `mine` by default. Picked defaults (Moshe asked for this work to go ahead, with open choices reported): Mix panel `Add recording as stem` and Recordings list `Add to composite`; name `<stem name> (<recording name>)`; marked `mine`.
- [x] 1.2 Update `design.md` with the decisions.

## 2. Models and storage

- [x] 2.1 Add a stem source kind (track or recording) in `audio-library-models`, with tests: `recording?: { id, durationMs }` on `CompositeStem`, parsed tolerantly; `getStemSourceKind`, `getStemTrackId`; availability, length and re-link read the source kind (re-link drops the recording, a recording stem does not block re-linking another stem to its track).
- [x] 2.2 Resolve a recording stem's audio and offset from its clock anchor, with tests: `planRecordingStem` (which recordings fit a composite and why not, the offset from the first playing stretch, the anchor stem's offset and the nudge, the default name) and `addCompositeRecordingStem` (adds the stem, marks it mine, refuses the same recording twice).
- [x] 2.3 Key the prepared stems cache by source kind and id: the stem loader resolves a stem's source (track or recording), a recording stem's content version is `recording:<id>`, its audio is the recordings store's WAV, a missing recording raises `StemMissingError`.

## 3. UI

- [x] 3.1 Add `Add recording as stem` from a composite and from the Recordings list: the composite store's `addRecordingStem`, the Mix panel button and recording picker sheet, and the recording row's `Add to composite` with a composite picker.
- [x] 3.2 Show the stem in the Mix panel with the missing state when the recording is gone (`Recording deleted`), and keep the waveform, export, offline and bundle paths right for recording stems.
- [ ] 3.3 Verify in the browser preview: add a recording, play in step, mute, delete the recording (browser scenario `composite-recording-stems`, run in CI).

## 4. Validation

- [ ] 4.1 Run `lint`, `test`, `typecheck` and `build` for the affected projects and clear Problems in touched files.

## Follow-ups

- [ ] F.1 Reload the composite engine in place after a stem is added, re-linked or moved, so a take added while playing is heard without starting again.
- [ ] F.2 Line up a take that was paused, seeked or looped while recording: today only its first playing stretch places it, so later stretches can drift.
- [ ] F.3 Offer takes recorded at another speed or key, stretched back to the track's speed and key.
- [ ] F.4 Show a deleted take as missing in the Composites list row too (it shows in the Mix panel and the export sheet, not in the row's stem count).
- [ ] F.5 Apply a take's own level (set in the Recordings panel) to its stem's volume when it is added.
- [ ] F.6 Maybe offer `Add a recording` from a composite's row menu as well as from its Mix panel.
