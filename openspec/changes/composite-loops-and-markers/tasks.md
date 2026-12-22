## 1. Design with the user

- [x] 1.1 Explore and record the entry points (playback sheet overflow, Composites row menu, Files composite menu, Mix panel) and where a composite's markers and loops are listed.
  - Done (2026-12-18): chosen without a design session, for Moshe to review: playback overflow (`Make loop`, `Markers`, `Add marker here`), the Composites and Files composite row menus (`Make loop`, `View loops`, `Markers`), no Mix panel entry. See design.md.
- [x] 1.2 Update `design.md` with the chosen entry points.
  - Done (2026-12-18): design.md records the owner kind (`ownerKind: 'composite'` on the loop) and the entry points; no open questions left.

## 2. Models and storage

- [x] 2.1 Add a `composite` owner kind for loops in `audio-library-models`, with tests.
  - Done (2026-12-18): `NamedLoop.ownerKind?: 'composite'` (checked by `isNamedLoop`), and `composite-loop-owner.ts` with `isCompositeLoop`, `resolveLoopOwnerKind` and `withCompositeOwnerSources` (tracks plus the composites' synthetic sources).
- [x] 2.2 Add the loops collection write path for a composite owner in `audio-library-runtime`, with tests.
  - Done (2026-12-18): saving and listing loops keep the owner kind and take a composite loop's name from its composite (an unknown kind is dropped); `deleteComposite` (`delete-composite-from-repository.ts`) removes the composite's loops and re-syncs the file tree; playlists and folders resolve composite loops over the composite's source. The app's composite store deletes through the repository, and the loops list re-reads when a composite with loops is deleted or renamed (`hasStaleCompositeLoops`).
- [x] 2.3 Add marker add, edit and remove to the composite store, with tests.
  - Done (2026-12-18): the list edits (add with `Marker N`, rename, move, delete, clamp to the length, 200 cap) moved to `marker-list-edits.ts` in the models and serve both the runtime's track markers and the composite store's new `addMarker`, `renameMarker`, `moveMarker` and `deleteMarker` (`composite-marker-store.ts`), which take the composite's length from the caller.

## 3. Playback

- [x] 3.1 Play a composite loop as the same range of the mix, wrapping in the composite engine.
  - Done (2026-12-18): already in place from composite-tracks 3.7 (`resolveCompositeLoop` wraps the range on the engine when it repeats on its own; the source picks the engine). Now covered from storage too: a saved composite loop in a playlist plays that range over the composite's source (`composite-loops-storage.spec.ts`).
- [x] 3.2 Clamp loop and marker positions when the composite length changes.
  - Done (2026-12-18): clamped on read, storage keeps the saved value: `createCompositeSource` pulls markers past the end to it, `createLoopPlayableItem` reads a composite loop's range inside the length (`composite-source-kind.ts`); marker edits on a composite clamp with the length the caller passes.

## 4. UI

- [x] 4.1 Offer `Make loop` and the marker editor for a playing composite.
  - Done (2026-12-18): playback overflow (`Make loop` from the playhead, `Markers`, `Add marker here`, no `Recordings`), waveform long-press, composite loop menus (`Edit loop`, `Markers`), and `Make loop`, `View loops`, `Markers` on Composites and Files composite rows.
- [x] 4.2 List a composite's loops and markers using `createCompositeOwnerSources`.
  - Done (2026-12-18): `useCompositeOwnerSources` feeds markers, the loop builder, loop and playlist sections and the request handlers; Files loop rows resolve through `buildLoopSourcesById`. The Composites view keeps the loop section mounted (list hidden) so its rows' `Make loop` has the editor to open into.
- [x] 4.3 Verify in the browser preview: make a loop, play it, add a marker, delete the composite.
  - Done: the `composite-loops-markers` browser scenario does each step and passes in CI (PR 159). It found three bugs on the way, all fixed: a composite loop paused right after it started, and a deleted composite's loops stayed in the Loops list and in the player.

## 5. Validation

- [x] 5.1 Run `lint`, `test`, `typecheck` and `build` for the affected projects and clear Problems in touched files.
  - Done: all four pass for audio-library-models, audio-library-runtime and mobile-rehearsal-player. One file was already over the line limit before this change (F.5).

## 6. Follow-ups (Moshe, 2026-12-18: "Continue with the five ideas listed")

- [x] 6.1 Carry composite loops through a library backup and restore (F.2): the bundle keeps `ownerKind`, the selection, builder, parser and import keep a loop whose owner is a bundled composite, and playlist entries that play one survive, with tests. Composite markers already travel on the composite record.
  - Done: the bundle loop carries `ownerKind`; selection keeps a composite loop with its composite (a linked one pulls the composite in when outside references are included), the builder and import plan map its id and its playlist entries over the composite, and the parser keeps it when the composite is in the bundle. Tests in both packages; before the fix a restore lost the loop and its entries.
- [x] 6.2 Split `playlist-playback-queue-state.ts` under the 300-line limit without changing behaviour (F.5).
  - Done: the `Current queue` helpers moved to `transient-queue-session.ts` and the composite cleanup to `remove-composite-from-session.ts` (265 lines left).
- [x] 6.3 Draw the composite's waveform in the loop editor from its prepared stem peaks, and keep today's empty waveform when none are prepared (F.1).
  - Done: `useItemWaveformPeaks` draws a track's peaks or a composite's stem mix; the loop editor reads prepared stems even when the composite is not playing, and only once every playable stem is prepared. A composite loop's playback waveform now draws the mix too (it used the track path before).
- [x] 6.4 Trim a composite loop for good when the composite gets shorter than the loop (F.3). Moshe, 2026-12-18: "Trim it for good".
  - Moshe, 2026-12-21, on a loop that starts after the new end: "Move it to the end".
  - Done: removing, moving or relinking a stem cuts the composite's loops at its new end; a loop that starts after the end moves to the end and keeps its length (or covers the whole composite when longer). It only happens on these stem edits and only when every stem's length is known before and after, so a composite that only looks shorter (a stem's track left the library) keeps its loops as saved and clamps them on read. Browser scenario `composite-loop-trim`.
- [x] 6.5 Offer `Edit tags` for composite loops; no `Intro` in this change (F.4). Moshe, 2026-12-18: "Tags only".
  - Done: a composite loop's menu (Now playing, Loops, playlists, folders) offers `Edit tags` after `Add to playlist`, and playing a tag plays its composite loops over their composite. The browser scenario checks the menu offers it.
- [x] 6.6 Run `lint`, `test`, `typecheck` and `build` for the affected projects, and add browser scenario steps for user-visible changes.

## Follow-ups

- [x] F.1 Draw a waveform in the loop editor for a composite: it has no Drive file, so the editor opens without peaks today.
- [x] F.2 Check that a library backup and restore carries composite loops (`ownerKind`) and composite markers through.
- [x] F.3 Decide what a composite loop does when the composite gets shorter than the loop's start: today it reads as a zero-length loop at the end.
- [x] F.4 Consider `Edit tags` and `Intro` for composite loops, left out of this change with the rest of what a composite has none of.
- [x] F.5 Split `playlist-playback-queue-state.ts` in the mobile app: it was already over the 300-line lint limit before this change (330 lines), and the composite cleanup adds one more.
- [ ] F.6 Support an intro on composites and their loops. Moshe, 2026-12-18: "we should support adding an intro to composites". Needs the lead-in to join the composite engine.
- [ ] F.7 Split the library bundle files that were already over the 300-line limit before 6.1 (`library-bundle-selection.ts`, `library-bundle-import-plan.ts`, `library-bundle-builder.ts`, `library-bundle-parser.ts`).
