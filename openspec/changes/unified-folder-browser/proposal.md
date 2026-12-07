## Why

The app browses folders in eight places, built five different ways. Moving through folders, choosing a destination, searching, loading and errors behave differently on each surface:

| Surface                                                            | Where                                                                     | Today                                                                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library Files                                                      | `library/components/saved-rehearsal-library-section/files-view.tsx`       | Explorer nav bar, tappable breadcrumbs, `ExplorerListRow` rows, partial selection, sort and search                                                 |
| Add from Drive                                                     | `library/drive/components/drive-discovery-panel.tsx`                      | Same explorer chrome plus a root switcher, skeleton loading rows, search with `Search results` return, a basket with covered rows and `Select all` |
| Row `Move` / `Copy` in Files                                       | `library-files-destination-actions.ts` + `OptionsMenuSheet`               | An options menu: `Move here`, a `Back to <parent>` row and one row per subfolder. No breadcrumb or search. Name-conflict recovery inline           |
| Bulk `Move` / `Copy`                                               | `library/selection/files-bulk-destination-picker.ts` + `OptionsMenuSheet` | A second options-menu picker. It disables folders that would move into themselves and marks `(current folder)`                                     |
| Drive import review destination                                    | `screens/drive-import-review/destination-picker-section.tsx`              | A flat radio list of every library folder by full path. Does not scale                                                                             |
| Bundle import / restore destination                                | `library/bundle/restore-import-preview-steps.tsx` + `folder-choices.ts`   | An indented radio tree of every folder. Does not scale                                                                                             |
| Save to Drive folder (sheet music, recording and composite export) | `library/sheet-music/drive-picker/drive-folder-picker-sheet.tsx`          | A sheet with root buttons, a `My Drive / A / B` text path, an `Up` button, plain rows and `Save here`. Remembers the last folder                   |
| Sheet music file from Drive                                        | `library/sheet-music/drive-picker/drive-sheet-music-picker-sheet.tsx`     | The same sheet plus folder-scoped search that can be widened, a filtered-types note, duplicate refusal and paging                                  |

The same person sees `Up` in one sheet, a breadcrumb in another, `Back to Choir` as a menu row in a third, and a long list of paths in a fourth. Each surface also has features the others lack: only the Drive pickers remember where you were, only the bulk picker blocks invalid targets, only Files has a breadcrumb, and none of the destination pickers can make a new folder. New use cases, such as moving files right after adding them from Drive, would need a ninth variant.

## What Changes

- Add one reusable **folder browser** for the mobile app. It works over any tree through a small source adapter, with two built-in sources: the library tree and Google Drive. It has three modes:
  - `browse`: inline, full height, with row actions, playback and multi-selection (Files, Add from Drive).
  - `pick-folder`: choose a destination, with a `<Verb> here` footer (Move, Copy, Add, Import, Save).
  - `pick-item`: choose one item that passes a filter (sheet music from Drive).
- It can sit inline in a screen, embedded compact in a screen section (import review), or in a bottom sheet (every picker).
- One consistent chrome: a root switcher only when the source has more than one root; a navigation bar with back and title; a horizontally scrolling, tappable breadcrumb that replaces `Up`, text paths, `Back to …` rows, flat path lists and indented trees; search scoped to the current folder that can be widened to everywhere, with recent terms and a way back to results; skeleton loading rows, paging, empty and failure states (`Reconnect Drive` / `Try again`).
- Destination features available to every picker: blocked targets shown disabled with a reason; `(current folder)` context; `New folder` inside the picker; recent destinations as chips; opening at the most useful folder (last used, current Files folder, or the item's own folder); inline name-conflict recovery.
- Replace all eight existing surfaces with the shared component, keeping the copy and behavior each surface's specs require. Retire `buildBulkDestinationPicker`, `buildLibraryFilesDestinationPicker`, `DestinationPickerSection`, `buildFolderChoices`, `DriveFolderPickerSheet`'s and `DriveSheetMusicPickerSheet`'s bespoke browsing UI.
- New use case, **quick move after adding from Drive**:
  - Saving one Drive file shows a confirmation with `Move…`, which opens the library folder picker and moves the new Files entry.
  - A finished bulk import offers `Move N items…` for the items it created at the destination root.
  - The Save pill gains `Save to…` (long press, or its menu) to choose the destination before saving.
  - Recent destinations make a repeated move two taps.

Mock: `mockups/folder-browser.html`, rendered as `mockups/folder-browser.png`. Approved on 2026-12-07 with picker sheets at a fixed height and actions pinned to the bottom.

Not included: quick move for sheet music, which is attached to a track and is not a library file; dragging rows between folders, a split-pane or desktop tree layout, browsing other cloud providers, and changing the Files sort and filter model.

## Capabilities

### New Capabilities

- `folder-browser`: the shared browsing component: sources, modes, navigation chrome, search, loading and failure states, selection, destination picking with blocked targets, new folder, recent destinations, and its accessibility.

### Modified Capabilities

- `mobile-library-organization`: Files, row and bulk move or copy, import review and bundle import destinations use the folder browser; files added from Drive can be moved straight away.

## Impact

- `packages/mobile-rehearsal-player`: new `src/app/library/components/folder-browser/` (component, pure model, hook, picker sheet), a library-tree source and a Drive source, and migration of the eight call sites. The existing `explorer` primitives (`ExplorerListRow`, `ExplorerNavigationBar`, `ExplorerBreadcrumbBar`) become the folder browser's internals rather than being duplicated.
- `packages/audio-library-models`: a pure helper for a folder's ancestor path and descendant test in the library tree (today duplicated in `isInsideAny` and `buildFolderChoices`).
- `packages/google-drive`: no API changes expected. The Drive source wraps the existing browse, search and listing calls.
- Browser scenarios: a new `folder-browser` scenario plus updates to Files, Drive import, bulk move and sheet-music scenarios that relied on old labels (`Up`, `Back to …`).
- No new dependencies or Drive scopes.
