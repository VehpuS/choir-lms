## 1. Bundle model and parser (`audio-library-models`)

- [x] 1.1 Define bundle types (`LibraryBundle`, scope, bundle-local ids, per-source owner, `importedFrom`) and the current `formatVersion` (done: `library-bundle.ts`; adjusted tracks stay in `sources` with `adjustment`, as in the library; `recordings` is left out of the type until 2.3 and the parser ignores it, dropping playlist entries that carry a `recordingId`; `importedFrom` is defined but not yet on bundle entities, since it is set on import)
- [x] 1.2 Add `needs-access` to the source availability reasons and make existing exhaustive switches handle it
- [x] 1.3 Implement the tolerant parser: unknown fields ignored, malformed or unresolved entities dropped and counted, newer version refused, "not a bundle" refused
- [x] 1.4 Add version-upgrade steps scaffolding and a spec proving an older fixture upgrades
- [x] 1.5 Specs for the parser using representative fixtures (valid, damaged, newer, not JSON)

## 2. Bundle builder (`audio-library-runtime`)

- [x] 2.1 Build a whole-library bundle from repository state, re-keying entities to bundle-local ids and rewriting every cross reference
- [x] 2.2 Build a folder bundle: subtree, dependents (loops, adjusted tracks, playlists, composites) via the existing bulk-impact logic, with a count of references left out (done in `library-bundle-selection.ts`; the existing bulk-impact code is app-side and removal-oriented, so the dependents logic is a pure runtime function instead. Dependents living elsewhere get a top-level link in the bundle; loops and composites linked in the folder whose tracks are outside are dropped and counted)
- [x] 2.3 Include recordings only when selected; reference an existing Drive copy from `RecordingExports`, otherwise mark the audio for upload (confirmed: recordings live only in a web IndexedDB store, native has none, outside the repository. Decided with the user: metadata-only format now. Done: `LibraryBundleRecording` with lineage re-keyed and audio `drive` or `not-uploaded`, builder returns `recordingsToUpload` and `uploadSizeBytes`. Reading recordings from IndexedDB, uploading the audio and restoring it are app-side and belong to 6.x and 7.x)
- [x] 2.4 Specs: ids rewritten, no device ids leak, dependents included, outside references counted, recordings off by default
- [x] 2.5 Optional `includeOutsideReferences` for a folder bundle: pull in the outside tracks, composites and referenced loops that the folder's playlists, composites and linked loops use, without snowballing, with `includedOutsideItemCount` for the preview (added at the user's request after the UI mock; spec, design and specs updated)

## 3. Import planner (`audio-library-runtime`)

- [x] 3.1 Read the Drive import planner/classification and the placement plan, and note in this task what is reused (reused: the placement rules' `resolveRehearsalLibraryAvailableNodeName` and sibling-name lookup for the import root name and sibling names; the Drive import's convention that a plain track's id is `drive:<driveFileId>` so reuse by Drive file and retries are automatic. Not reused: the Drive import planner and its classification, which are app-side and shaped around Drive folder enumeration rather than a bundle)
- [x] 3.2 Plan an additive import: new import folder, recreated tree, name conflicts via the placement rules, id mapping for all entities
- [x] 3.3 Reuse a source with a matching `driveFileId`, merge tags, fill lyrics, sheet music and markers only where empty
- [x] 3.4 Record `importedFrom` on created entities and the import root, never on reused sources (done: `importedFrom` is optional on tracks, loops, playlists, composites and folders and survives storage; composite parsing keeps it)
- [x] 3.5 Specs: reuse, tag merge, content kept, conflicts, partial-failure retry does not duplicate

## 4. Import execution and replace (`audio-library-runtime`)

- [x] 4.1 Execute an import plan through the repository write queue with outcomes, progress and cancel, following the Drive import executor's shape (done: phases tracks, composites, loops, playlists, tree with one bulk write each, so imported items sit only in the import folder; stops at the first failure and resumes by re-planning with the same import id. Deviation: entities are written in bulk through new repository methods `importLibraryEntities` / `importLibraryTreeNodes` rather than per-entity saves, which would give each item a stray root link and re-read every collection per item)
- [x] 4.2 Add `replaceLibrary(ownerId, state)` to the repository: stage new values, one swap marker write, tree last
- [x] 4.3 Recover an interrupted swap on load (finish or roll back) so the library is never half replaced
- [x] 4.4 Specs: replace commits once, interrupted swap recovers, derived caches left alone except for removed sources

## 5. Drive I/O (`google-drive`)

- [x] 5.1 Ensure `Choir LMS/Backups` and `Choir LMS/Shares` using the folder-ensure helper
- [x] 5.2 Upload a bundle with the `choirlmsBundle` app property and a dated name, using the resumable uploader; no partial file left listed on failure
- [x] 5.3 List bundles from the user's folders and `Shared with me`, with the name-pattern fallback; verify early that `appProperties` of shared files are readable with the read-only scope (not verifiable offline: listing falls back to the name pattern, so shared bundles are found either way; check it with two accounts in 9.1. Share files are named `choir-lms-share-<folder> <date>.json` so the fallback can recognise them, a small change from the design's `<folder name> <date>.json`)
- [x] 5.4 Prune old backups to the limit after a successful write, only app-created files, never an uncommitted pre-restore backup
- [x] 5.5 Per-file access probe with bounded concurrency, and owner lookup for export
- [x] 5.6 Specs for each helper with a fake Drive client

## 6. Backup and restore UI (`mobile-rehearsal-player`)

- [x] 6.1 `Back up library` action with the write-scope check, recordings picker (off by default, size total) and confirmation
- [x] 6.2 Restore sheet listing backups, with the `Add to my library` / `Replace my library` choice and neither preselected
- [x] 6.3 Replace flow: pre-restore backup with all recordings, stop on failure, confirmation naming what is replaced, success message pointing at the undo backup
- [ ] 6.4 Specs for the pure view models (done: `bundle-flow-model.spec.ts`, `bundle-service.spec.ts`); verify in the browser preview with the disposable test library (signed-out paths verified: the account menu entries, the `Allow saving to Drive` sheet and the folder `Share…` action; the signed-in flows need the user to sign in with Drive access)

## 7. Share and import UI (`mobile-rehearsal-player`)

- [x] 7.1 `Share` action on a library folder: preview with counts, left-out references and recordings choice and the choice to include the outside items its playlists use (off by default, with how many would be added), then write to `Shares` and show how to open it in Drive
- [x] 7.2 Import list of bundles (own and `Shared with me`) and the import preview (new, reused, dropped, needs access)
- [x] 7.3 Destination chooser and import progress with cancel; show `Imported from` on the import root folder
- [ ] 7.4 Specs for the view models (done); verify in the browser preview (needs the user to sign in, together with 9.1)

## 8. Missing-access guide

- [x] 8.1 Group needs-access sources by owner, falling back to the bundle author, and detect a shared original folder from `sourceLocation`
- [x] 8.2 `Open in Drive`, `Email owner` (mailto), `Copy list` and `Check again` actions; copy that does not claim a cause
- [x] 8.3 `needs-access` row state with `Open in Drive` and `Remove from library`, playback blocked with the clear message, recovery on a successful check
- [x] 8.4 Specs for grouping, mailto and copy text, and recovery keeping loops and links

## 9. Wrap-up

- [ ] 9.1 Manual verification with two Google accounts: share a folder, import with and without access, request access, check again (needs the user to sign in)
- [x] 9.2 Update the README and the architecture notes for the new package responsibilities
- [x] 9.3 Run lint, test, typecheck and build for the affected projects through Nx

## 10. Future tasks (found while implementing; explore with a user before building)

- [x] 10.00 Drive `contains` matching on `choir-lms-` names is unverified against the live API (token and hyphen handling); confirm in 9.1 and, if it misses, list by `mimeType` and filter by name on the client (done 2026-12-29: the live search listed a `choir-lms-share-` file with no app property, so no fallback is needed)
- [x] 10.0 Concurrent edits while an import or replace runs are not serialized against the bulk collection writes; block or queue UI edits during an import (decide with a user before 6.x/7.x) (resolved: the flows run in a modal sheet that covers the screens until it finishes, so the library can't be edited from the UI meanwhile, and nothing else writes these collections; revisit if a background writer is added)
- [x] 10.1 Playlist entries that play a recording (`recordingId`) are dropped from bundles and counted as left out; carry them once recordings travel in a bundle end to end (done: an entry carries the bundle id of an included recording, stays left out and counted when the recording is not included, and is dropped and counted on read when the bundle lacks that recording. Import always writes the entry, pointing at the id the recording will get; playback skips an entry whose recording is not on the device, so it lights up after a later restore. The planner now returns `idMaps.recordings` and restore uses it, and Replace gets a unique import id so restored recording ids never collide with an earlier replace's)
- [x] 10.2 Restoring recording audio into the web IndexedDB store, and what native should do while it has no recordings store (decide with the user before 6.x) (done with the user's choices: restore is opt-in at restore and import time, off by default, with the size shown; native says plainly that recordings can't be restored there yet. Audio is downloaded from the Drive copy, decoded and stored like a fresh take, attached to the imported track or loop, and marked as already on Drive so it is not uploaded again; ids derive from the import so a retry skips what is there. Not yet exercised against live Drive)
- [ ] 10.3 `Copy list` uses the clipboard on the web and the system share sheet on a phone, because no clipboard module is installed; add `expo-clipboard` if a true copy is wanted on native (a dependency change, so decide first)
- [x] 10.4 The Replace confirmation does not yet show the upload size of the recordings that the safety backup will add; compute it from the recordings picker data (done: `sumRecordingUploadBytes` feeds the confirmation)
- [x] 10.5 Restoring recording audio from a bundle is not built (see 10.2); Replace leaves the on-device recordings in place and the safety backup keeps their audio (superseded by 10.2)
- [x] 10.6 Derived caches (audio cache, prepared stems, offline copies) of tracks that a Replace removes are not dropped yet; `replaceLibrary` returns the removed ids for this (resolved: removing a track never clears its audio or offline copies either, so Replace matches that policy; the prepared stems of removed composites are pruned after the library reloads)
