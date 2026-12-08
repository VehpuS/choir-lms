## 0. Mock

- [x] 0.1 Mock of the folder browser's anatomy, its three modes on library and Drive sources, and quick move after adding (`mockups/folder-browser.html`, rendered as `mockups/folder-browser.png`)
- [x] 0.2 Mock approved. Revised from feedback: picker sheets keep one fixed height, with actions pinned to the bottom. Open questions resolved in `design.md`: Move and Copy share `library-move` recents; sheet music gets no quick move

## 1. Shared model

- [x] 1.1 `isFolderInsideAny` and `getFolderAncestorPath` in `audio-library-models` (library tree), with specs. Replace `isInsideAny` in `files-bulk-destination-picker.ts`
- [x] 1.2 `folder-browser/model/navigation.ts`: stack reducer (`open`, `goBack`, `jumpTo`, `switchRoot`, `openAt`) and breadcrumb items, with specs
- [x] 1.3 `folder-browser/model/listing-state.ts`: loading / ready / paging / failed / empty per mode, with abort on navigation, with specs
- [x] 1.4 `folder-browser/model/destination-rules.ts`: `canChoose` results, `(current folder)` labeling, row dimming, `blockMoveIntoSelection`, `blockDriveRoot`, with specs
- [x] 1.5 `folder-browser/model/recent-destinations-store.ts`: per-purpose recent list (5, most recent first, pruned; `library-move` shared by Move, Copy and quick move), with specs. Old `save-folder-storage.ts` keys migrate on first read: sheet music to `drive-save`, recording and composite exports to `drive-export` (kept apart, decided 2026-12-08)

## 2. Sources

- [x] 2.1 `createLibraryFolderSource` over the library tree (list, search with path meta, `pathTo`, `createFolder` with conflict suggestion), with specs
- [x] 2.2 `createDriveFolderSource` over `@org/google-drive` (roots, paging, scoped search, `pathTo`, failure classification), with specs against a fake client. The Drive calls read a whole folder, so `list` returns no next page and reports rows as they arrive through a new optional `onProgress` on `list` and `search` (the hook handles it in 3.1). The source takes a `DriveFolderSourceClient` already narrowed to its files (sheet music, audio or folders only); each migration builds its client. `pathTo` answers for folders listed this session; recents keep their own path. `New folder` uses the client's `createFolder` (find-or-create, `ensureDriveFolder`)

## 3. Component

- [x] 3.1 `useFolderBrowser` hook wiring source, navigation, listing and search (controlled or uncontrolled location). `useFolderBrowserListing` runs one listing (folder or search) through the reducer, which gained a `page-progress` action for streamed rows; the listing copy moved to `model/listing-copy.ts`. Moving folders clears the search; `setQuery` starts a search, so the search bar (3.2) calls it on submit; a folder found by search opens at its `pathTo` path; a page with nothing listed in the mode pages on by itself
- [x] 3.2 `FolderBrowser` chrome: root switcher, navigation bar, breadcrumb, search bar with scope, recent search terms, states. Built on the `explorer/` primitives, with component specs. Split into `FolderBrowserHeader` (root switcher, back and title, `Folder path` breadcrumb below a root, search with scope menu, recent terms while the field is focused, results line, incomplete note, a slot for chips and cards) and `FolderBrowserList` (skeleton rows, failure card, empty line, default folder and item rows or the caller's `renderItemRow`, paging footer), so the sheet can pin one and scroll the other; `FolderBrowser` stacks both. State comes from `useFolderBrowser`, held by the caller. The skeleton rows moved from Add to `explorer/explorer-loading-rows.tsx`; `useRecentSearchHistory` takes an optional storage. Search-term highlighting stays with Add's rows and moves over in 4.7
- [x] 3.3 `pick-folder` footer, recent destination chips, `New folder`, inline conflict card; `FolderPickerSheet` at a fixed height with the footer pinned to the bottom (add a fixed-height `size="tall"` option to `BottomSheetSurface`: header, a flexible scrolling body, a pinned footer). `FolderPickerPanel` fills its container: header with chips, scrolling rows, cards, then the footer (`New folder`, `Cancel`, `<Verb> here` with the refusal as text and hint). `FolderPickerSheet` is the panel in a `tall` sheet and closes after a successful choose. It opens at `initialPath`, else the last recent destination (pruned by `folderExists`), else the first root. `onChoose` returns `done` or an issue with an optional one-tap recovery; a throw reads as an issue. The flow is a pure reducer (`model/folder-picker-flow.ts`). `OutlinedActionButton` gained `accessibilityHint`. The sheet's on-screen layout is checked in the 3.6 scenario once 4.1 mounts it
- [x] 3.4 `pick-item` mode with accept/refuse and the hidden-types note. `FolderItemPickerPanel` / `FolderItemPickerSheet` (tall sheet): `isListed` hides other items, `hiddenItemsNote` sits under the chrome, a tap picks through `onPick` unless `accept` refuses, and the refusal shows above the `Cancel` footer until the folder or search changes. The caller closes the sheet after a pick
- [x] 3.5 `embedded` variant; small-height collapse of chips and search. `EmbeddedFolderPicker`: chrome plus a fixed-height list (320 by default) with no footer; it reports the folder shown (path and any refusal) on open and after every move, and the screen's pinned action commits and records the recent destination. It has no `New folder` (import review has none today). `formatFolderBrowserPath` gives the screen its path line. Below 640 pt window height the header folds search and its `extras` slot (recent chips) behind a `Search` button in the navigation bar, unfolding while a search runs (`model/header-layout.ts`). Specs set the window size through `test-support/window-size.ts`, since node has none
- [x] 3.6 `folder-browser` browser scenario over the mock library and mock Drive: navigate, breadcrumb jump, scoped and widened search, blocked target, new folder, recent chip; the footer's position is the same in a short and a long folder. Needs the component mounted in the app, so it is written after 4.1 (library steps) and extended after 4.5 (Drive steps) (order decided 2026-12-08). Library steps done in `folder-browser.scenario.ts` with 4.1; Drive steps in `drive-save-folder.scenario.ts` with 4.5 (New folder in Drive, the refused shared root, the chosen folder returned and reopened)

## 4. Migrate call sites (one per task; delete the old helper with its last caller)

- [x] 4.1 Files row `Move` / `Copy` → `FolderPickerSheet` (retire `buildLibraryFilesDestinationPicker`'s menu actions; keep conflict recovery). `LibraryFilesDestinationPickerSheet` opens in the row's folder (or where the user last chose, after a rename), eyebrow `Move “<name>”`, title `Choose a folder`, `library-move` recents, `New folder`. A move refuses the row's own folder and, for a folder, itself and below; a copy goes anywhere. `toLibraryFilesPickerResult` keeps both recoveries: a clashing copy retries under the suggested name; a clashing move opens the rename dialog, and the picker returns at the same folder. The placement flow's submit now returns its result. `library-files-organize` follows the new picker. Fixed on the way: `create-finished` left the picker busy, and an annotated arrow inside a ternary broke the Babel export (see F.3)
- [x] 4.2 Bulk `Move` / `Copy` → `FolderPickerSheet` (retire `buildBulkDestinationPicker`)
  - `selection/files-bulk-destination-picker-sheet.tsx` over the library source, eyebrow `Move N items`, recents shared with `library-move`. The model (`files-bulk-destination-picker-model.ts`) adds the origin refusal the old menu lacked: a move back into the one folder every selected item sits in is refused; a selection spanning folders (Loops, Playlists views) has no origin.
  - A clean plan places from the picker and shows a failure in place; a plan with conflicts closes the picker and opens the existing conflict review. `library-files-bulk` scenario extended with a bulk move.
- [x] 4.3 Drive import review destination → embedded browser (retire `DestinationPickerSection`, `sortDriveImportDestinationFolders`)
  - `DestinationPickerSection` keeps its name but now wraps `EmbeddedFolderPicker` over the library source (no `New folder`, as designed). The folder shown is the destination; `Confirm import` records it under `library-import`, and the review opens at the last import destination. The flat path list, `sortDriveImportDestinationFolders` and `DriveImportDestinationFolderOption` are gone.
  - The list is 240 px here rather than the default 320, so the mode toggle and summary stay near the fold. `drive-import` scenario extended: import into a subfolder, and the destination is remembered.
- [x] 4.4 Bundle import / restore destination → `FolderPickerSheet` with `Add here` (retire `buildFolderChoices`)
  - `bundle/bundle-destination-picker-sheet.tsx` browses the library as loaded when the step opens (no `New folder`: the import makes its own folder). It shares `library-import` recents with the Drive import review, and the eyebrow is `Add “<folder>”` or `Add a library`.
  - `A new folder is created here…` moved to a new optional `footerNote` on the picker panel, shown over the actions unless a refusal takes its place (spec added). The `destination` state now holds the tree; `selectDestination` is gone; `startImport(folderId)` and `closeDestination` replace them (the picker closes itself after `Add here`, so closing must not cancel the running import).
  - `restore-import` scenario now adds the backup into a subfolder.
- [x] 4.5 Save to Drive folder (sheet music, recording export, recording auto-export, composite export) → `FolderPickerSheet` over Drive (retire `DriveFolderPickerSheet`'s browsing UI; switch the four callers from `save-folder-storage.ts` to `drive-save` / `drive-export` recents and delete it)
  - `drive/save-folder-picker/`: a folders-only Drive client (`browseDriveSheetMusic` without its files; `New folder` through `ensureDriveFolder`) and `DriveSaveFolderPickerSheet` (`Save here`, `blockDriveRoot('shared')`, the old note as `footerNote`). The source gained an optional `canCreateFolderIn`, so `New folder` is hidden at the Shared with you root.
  - Sheet music opens at the track's own Drive folder, then the last `drive-save` destination. Exports start on the last `drive-export` folder (`restoreLastDriveExportFolder`, which also carries the old key over).
  - Behavior change: a folder is now remembered when chosen in the picker, not after a successful save or export. Say if the old timing matters.
  - The sheet only cancels the flow on a close without a choice (the picker closes itself after `Save here`). Deleted: `DriveFolderPickerSheet`, `folder-mode-model.ts`, `save-folder-storage.ts` and their specs. New `drive-save-folder` scenario (Drive steps of 3.6).
- [ ] 4.6 Sheet music file from Drive → `FolderPickerSheet` `pick-item` (retire `DriveSheetMusicPickerSheet`'s browsing UI and `DrivePickerNavigation`)
- [ ] 4.7 Add from Drive → `FolderBrowser` `browse` with Drive source, keeping the Save pill, basket selection and search restore (retire `buildDriveFolderNavigationStack`)
- [ ] 4.8 Library Files → `FolderBrowser` `browse` with library source, keeping rows, sort, filters, the floating `+` and reveal flows
- [ ] 4.9 Update affected browser scenarios and labels (`Up`, `Back to …`); run `browser-test` and `browser-test-matrix` once

## 5. Quick move after adding from Drive

- [ ] 5.1 Success toast in Add after a single save, with `Move…` and `Open` (reuse the Library success toast pattern)
- [ ] 5.2 `Move…` opens the library picker (`library-move` purpose) and moves the new file link; confirmation toast `Moved to <folder>`
- [ ] 5.3 `Save to…` from the Save pill's long press and the row menu, saving straight into the chosen folder through `fileLink.parentFolderId`
- [ ] 5.4 `Move N items…` on Drive import completion, using the bulk move plan
- [ ] 5.5 Browser scenario: save a mock Drive file, move it with `Move…`, then save another and move it in two taps; adding sheet music from Drive shows no `Move…`

## 6. Docs

- [ ] 6.1 README and `CLAUDE.md` architecture notes name the folder browser; `ui-consistency` skill lists it as the only folder-browsing surface
- [ ] 6.2 Sync specs (`folder-browser`, `mobile-library-organization`) and archive

## Follow-ups

- [ ] F.1 `collectDescendantFolderIds` in `audio-library-runtime/src/lib/rehearsal-library-file-guards.ts` repeats the parent walk now in `getFolderAncestorPath` / `isFolderInsideAny`; consider reusing the models helper there (seen while doing 1.1)
- [ ] F.2 `getAncestorFolderIds` in `mobile-rehearsal-player/src/app/library/saved-rehearsal-library/files-selection.ts` walks a node-id parent map (folders and file links) by hand; check whether it can build on `getFolderAncestorPath` (seen while doing 1.1)
- [ ] F.3 `tsc` and lint accept an arrow function with a return type annotation inside a ternary (`cond ? async (a): Promise<T> => … : undefined`), but the Babel export fails to parse it, so only `build` / `build-browser-test` catches it (seen in 4.1, `library-folder-source.ts`). Feedback needed: whether to add a lint rule that bans the pattern (no core ESLint rule does; it would be a `no-restricted-syntax` selector) or leave it to the build step
- [ ] F.4 The Drive save picker has no search: `@org/google-drive` searches only audio and sheet music files, not folders, and the old picker had none either (seen in 4.5). Needs a folder-search query in `google-drive` (name contains, folder MIME type, optionally under a folder). Feedback needed: whether folder search in Save to Drive is wanted
