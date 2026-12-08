## Context

Two shared primitives already exist in `src/app/library/components/explorer/`: `ExplorerNavigationBar`, `ExplorerBreadcrumbBar`, `ExplorerListSurface` and `ExplorerListRow`. Rows already carry the selection model (empty, partial and checked glyphs, `aria-checked`, long-press entry). Files and Add from Drive use these primitives, but each composes its own navigation state, search, loading and empty states around them. The six pickers use none of them. Two are `OptionsMenuSheet` action lists, two are full-tree radio lists, and two are Drive sheets with their own `Up` and text path.

The navigation state differs too:

- Files keeps a current folder id in `useLibraryFiles`.
- Add keeps a `DriveBrowseLocation[]` stack, built by `buildDriveFolderNavigationStack`.
- The Drive pickers keep a `DrivePickerNavigation { stack }`.
- The options-menu pickers keep a single `pickerFolderId`.

See `mockups/folder-browser.html` (rendered as `mockups/folder-browser.png`) for the target UI. It was approved at review on 2026-12-07 with one revision: picker sheets keep a fixed height with actions pinned to the bottom. It covers:

- the eight surfaces it replaces
- the component's anatomy and its shared states
- browse mode (Files, and Add while searching and selecting)
- the pickers (bulk move, Save to Drive, sheet music, import review)
- the quick-move flow
- a feature matrix

## Goals / Non-Goals

**Goals:**

- One component, one navigation model and one set of states for every folder-browsing surface.
- Keep each surface's best feature and make it available everywhere (see the matrix in Decision 7).
- A pure, unit-tested model; React and Drive I/O stay at the edges.
- Make new destination flows (quick move after adding) a few lines at the call site.

**Non-Goals:**

- Drag and drop between folders, multi-pane layouts, a persistent tree sidebar.
- Changing what Files rows do (playback, menus, sort, filters). Files keeps its row renderer.
- New Drive scopes or Drive API calls.

## Decisions

### 1. A source adapter, not two components

```ts
type FolderBrowserLocation = { id: string; name: string; rootId: string };

type FolderBrowserEntry<Item> =
  | { kind: 'folder'; id: string; name: string; meta?: string[] }
  | { kind: 'item'; id: string; name: string; item: Item; meta?: string[] };

type FolderBrowserSource<Item> = {
  roots: readonly FolderBrowserRoot[]; // Drive: My Drive, Shared with me. Library: Files
  list(
    folder: FolderBrowserLocation,
    page: { token?: string; signal: AbortSignal },
  ): Promise<{ entries: FolderBrowserEntry<Item>[]; nextToken?: string }>;
  search?(
    query: string,
    scope: FolderBrowserLocation | 'everywhere',
    signal: AbortSignal,
  ): Promise<{ entries: FolderBrowserEntry<Item>[]; isIncomplete: boolean }>;
  pathTo(folderId: string): Promise<FolderBrowserLocation[]>; // opening at a remembered or revealed folder
  createFolder?(
    parent: FolderBrowserLocation,
    name: string,
  ): Promise<
    | { status: 'created'; location: FolderBrowserLocation }
    | {
        status: 'failed';
        issue: { title: string; message: string; suggestedName?: string };
      }
  >;
  classifyFailure(error: unknown): 'needs-drive-access' | 'unavailable';
};
```

`createLibraryFolderSource({ tree, listItems?, createFolder? })` answers from the in-memory tree, so it has no loading state in practice. The caller rebuilds it when the tree changes. `listItems` lets a surface list its own items (Files rows); without it, only folders are listed. `createFolder` wraps the Files operation, which now takes an optional parent folder and returns the new folder's id. `createDriveFolderSource(client, token)` wraps the existing `@org/google-drive` browse, search and paging calls and `classifyDrivePickerFailure`.

Alternative: separate `LibraryFolderBrowser` and `DriveFolderBrowser` components that share primitives. That is what we have now, and it is what drifted.

### 2. Navigation is a stack of locations with a pure reducer

`folder-browser/model/navigation.ts` holds `{ stack: FolderBrowserLocation[] }` with `open`, `goBack`, `jumpTo(index)` (breadcrumb), `switchRoot` and `openAt(path)`. It replaces `DrivePickerNavigation`, `buildDriveFolderNavigationStack` (whose path-based rebuild becomes `openAt(await source.pathTo(id))`) and the single-id picker state. Files keeps `useLibraryFiles` as the owner of its current folder and drives the model through a controlled `location` / `onNavigate` pair, so `Show in Files` and reveal flows keep working.

### 3. Three modes, one chrome

|                       | `browse`                            | `pick-folder`                                                             | `pick-item`                                                 |
| --------------------- | ----------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Folder row tap        | opens                               | opens                                                                     | opens                                                       |
| Item row tap          | caller's action (play, preview)     | not listed, or listed dimmed with `showItems: 'dimmed'`                   | picks if `accept(item)` passes, otherwise shows the refusal |
| Footer                | none (Files keeps the floating `+`) | `<Verb> here` primary + `Cancel`; `New folder` when the source can create | `Cancel`                                                    |
| Selection             | optional (`selection` prop)         | no                                                                        | no                                                          |
| Row trailing controls | caller's (`renderRow`)              | none                                                                      | none                                                        |

Item rows in `browse` mode go through `renderRow(entry, defaultRowProps)`. Files keeps its rich rows (playback ring, overflow menu, tags) and Add keeps its Save pill, while both use the folder browser for chrome, states and navigation.

### 4. Presentation: inline, embedded, sheet

- `<FolderBrowser>`: inline, grows with the screen scroll (Files, Add).
- `<FolderBrowser variant="embedded">`: a fixed-height list inside a screen section, with breadcrumb and footerless selection of the shown folder (import review).
- `<FolderPickerSheet>`: `BottomSheetSurface` + `FolderBrowser` in `pick-folder` or `pick-item` mode, at one **fixed height** whatever it holds. The sheet takes the tall detent: the window height less the top inset and a fixed gap (96 pt in the mock), capped by the existing landscape panel rule. The header and chrome sit at the top, the footer is **pinned to the bottom** (above the bottom safe area), and the list fills the space between them and scrolls. A short folder leaves empty list space above the footer, never whitespace under the buttons, and navigating never moves or resizes the sheet or its buttons.
  - `BottomSheetSurface` gains a fixed-height option (`size="tall"`), so the sheet fills its height and lays out header, a flexible body and a footer. Today it sizes to its content. Other sheets keep today's content sizing.
  - In a screen (import review), the primary action sits in a footer pinned to the screen's bottom in the same way.

### 5. Destination rules are declared, not built into menus

`pick-folder` takes `canChoose(location): true | { reason: string }`. The picker disables the footer for the shown folder and shows that reason under it. It also dims a folder row that cannot be chosen _and_ has nothing choosable inside, with the reason as the row's meta line. Built-in helpers:

- `blockMoveIntoSelection(selectedFolderIds)`: no move into a selected folder or its descendants. Uses a new `isFolderInsideAny` in `audio-library-models`, which replaces `isInsideAny`.
- `blockDriveRoot('shared')`: you cannot save at `Shared with me` itself.
- `blockMoveToOrigin(originFolderId)`: a move into the folder the selection already sits in is refused with `The selection is already here.` (as in the approved bulk-move mock). Copy callers leave it out, since copying there is valid. With no single origin (a selection from several folders), it allows everything.
- A refusal is `{ reason, includesContents }`. Only a refusal that also covers the folder's contents (`blockMoveIntoSelection`) dims the row. A refusal of the folder alone (`blockMoveToOrigin`, `blockDriveRoot`) keeps the row openable, since a folder inside it may be allowed.
- Rules combine with `combineDestinationRules`; the first refusal wins.
- The `(current folder)` suffix is computed by the picker from an optional `originFolderId`.

Name conflicts are reported by the caller's `onChoose` returning `{ issue, recovery? }`. The picker shows it as a feedback card above the footer, with the recovery action (`Use "Name (2)"`, `Rename first`). This carries over today's Files row recovery.

### 6. Where a picker opens and what it remembers

`initialLocation` is chosen by the caller, in this order: an explicit folder (the item's own folder for `Move`, the current Files folder for bulk), then the last destination for that `memoryKey`, then the first root. `recentDestinations` is a small device store keyed by `memoryKey`: `library-move`, shared by `Move` and `Copy` (and by quick move); `library-import`; `drive-save` (sheet music Save to Drive); and `drive-export` (recording and composite exports). Each keeps five entries, most recent first, as full paths so a chip can reopen the folder, and entries are pruned when a folder no longer exists. It generalizes `save-folder-storage.ts`. Its two keys (`choirlms.sheet-music.save-folder` and `choirlms.recording-export.folder`) become `drive-save` and `drive-export`, each migrated once on its first read, so saves and exports keep remembering separately as they do today (decided 2026-12-08). Chips sit under the breadcrumb. A chip navigates to that folder; it does not commit, so `<Verb> here` is always the single commit point and is always labeled with the folder name.

### 7. Best-of matrix (what each surface contributes)

| Feature                                                     | From                    | Folder browser                       |
| ----------------------------------------------------------- | ----------------------- | ------------------------------------ |
| Back button + title, tappable scrolling breadcrumb          | Files, Add              | all modes                            |
| Root switcher (only when more than one root)                | Add, Drive pickers      | all modes                            |
| Search scoped to the folder, widen to everywhere            | sheet music picker      | all modes when the source can search |
| Recent search terms, `Search results` return, highlight     | Add                     | all modes                            |
| Skeleton loading rows, `Loading more…` paging               | Add, sheet music picker | all modes                            |
| Failure classification with `Reconnect Drive` / `Try again` | Drive pickers           | all modes                            |
| Multi-selection with partial and covered rows, `Select all` | Files, Add              | `browse`                             |
| Blocked targets with a reason                               | bulk picker             | `pick-folder`                        |
| `(current folder)` context                                  | bulk picker             | `pick-folder`                        |
| Inline conflict recovery                                    | Files row picker        | `pick-folder`                        |
| Remember last folder                                        | Drive folder picker     | `pick-folder` (+ recent chips)       |
| Filtered-types note, refusal (`Already added`)              | sheet music picker      | `pick-item`                          |
| Full path visible                                           | import review list      | breadcrumb + search result meta line |
| New folder                                                  | (none today)            | `pick-folder`                        |

### 8. Quick move after adding from Drive

- **Scope.** Quick move is for tracks added to the library from Add (single saves and bulk imports). It does not apply to sheet music chosen from Drive, which is attached to a track rather than placed in Files (see Resolved Questions).
- **Single save.** When `saveSource` succeeds from Add, a success toast (`Saved to Library` · `Move…` · `Open`) appears. It uses the dwell and screen-reader timing of the existing scoped success acknowledgment. `Move…` opens `FolderPickerSheet` over the library source, verb `Move`, `memoryKey: 'library-move'`, opening at the last destination. Choosing moves the new file link with the existing `moveFileLink`.
- **Save to….** The Save pill's long press and the row's overflow menu offer `Save to…`. The same picker is labeled `Save here`, and the folder is passed into `saveSource` as the new `fileLink.parentFolderId` that `save-source.ts` already supports.
- **Bulk import.** The completion section adds `Move N items…` when the import created top-level nodes. It moves those nodes (folders keep their contents) with the bulk move plan, so conflicts and blocked targets behave exactly as in Files.
- The toast reuses the Library success toast pattern (`screens/library/library-success-toast.tsx`, `LibraryFilesSuccessFeedbackCard`, `components/scoped-success-acknowledgment`), which already has an `Open` folder action. Add gets an equivalent host, and the card gains an optional `Move…` action. No new toast primitive is introduced.

### 9. Accessibility

- The breadcrumb is a `navigation` landmark labeled `Folder path`, and its current segment is announced as current.
- In `pick-folder`, the footer button's accessible name includes the folder (`Move here, Choir 2026`). A disabled footer exposes its reason through `accessibilityHint`.
- Recent chips are buttons named `Go to <folder>`.
- Loading and result-count changes use a polite live region, as Add does today.
- Rows keep `ExplorerListRow` semantics: a button outside selection mode, a checkbox with `aria-checked` inside it.
- Touch targets stay at least `appTheme.space.touchTarget`.

### 10. File layout

```
src/app/library/components/folder-browser/
  index.tsx                  FolderBrowser
  folder-picker-sheet.tsx    FolderPickerSheet
  chrome/                    root-switcher, search-bar, recent-destinations, states (loading/empty/failure)
  model/                     navigation.ts, listing-state.ts, destination-rules.ts, recent-destinations-store.ts (+ specs)
  use-folder-browser.ts      wires source + model + abort/paging
  sources/library-folder-source.ts
src/app/library/drive/drive-folder-source.ts
```

The `explorer/` primitives stay where they are and are used only by `folder-browser` and the existing entity lists (Tracks, Loops, Playlists, Tags, Queue), which are flat lists rather than folder browsers.

## Risks / Trade-offs

- **Files regressions.** Files is the most feature-dense surface. Mitigation: migrate it last among browse surfaces, keep `renderRow` so its rows do not change, and run the existing Files browser scenarios before and after.
- **One component growing too many props.** Mitigation: modes are a discriminated union, so `pick-item` cannot take selection props, and each mode's footer lives in its own small component.
- **Sheet height on small phones.** A fixed-height picker with root switcher, search, breadcrumb, chips and a pinned footer leaves little room for rows. Mitigation: chips and search collapse into the header (`Search` icon) below 640 pt window height, so the list keeps at least 4 rows visible. The sheet's height and the footer's position still stay fixed.
- **Empty space in a short folder.** A fixed height means a folder with one subfolder shows blank list space. This is chosen on purpose, so the buttons stay in one place while the user moves between folders.
- **Behavior differences retired.** The import review and restore flows lose their show-everything list. The breadcrumb plus search covers deep trees better, and the selected folder's full path stays visible above the footer.

## Migration Plan

Build the model and the component behind no call site first, then migrate one surface per task in this order. Each step lands with its browser scenario green:

1. Row and bulk move/copy pickers
2. Import review destination
3. Bundle import destination
4. Save to Drive folder picker
5. Sheet music file picker
6. Add from Drive
7. Files

Old helpers are deleted in the same task that removes their last caller. Rollback is per task.

## Resolved Questions

- **Move and Copy share recent destinations.** Both use the one `library-move` purpose, so a folder chosen to copy into is offered next time for a move too, and the other way round. Decided at mock review, 2026-12-07.
- **Sheet music gets no quick move.** Sheet music is not a library file: it is attached to a track and has no place in the Files tree. So adding sheet music from Drive shows no `Saved to Library` toast and no `Move…`, and `Save to…` is not offered there. Quick move applies only to tracks added to the library from Add. Saving sheet music _to_ Drive keeps its own `drive-save` recent destinations. Decided at mock review, 2026-12-07.
- **Picker sheets keep a fixed height with actions pinned to the bottom** (Decision 4). Decided at mock review, 2026-12-07.
- **Add and Files adopt the folder browser's navigation and chrome, not its data hook.** Add keeps `useDriveLibrary` (browse cache, progressive search, `Search results` return, basket across search and browse, `Show in Add`), now on `FolderBrowserNavigation` and the shared root switcher; Files does the same with its own state. Porting those behaviors into `useFolderBrowser` would risk the most-tested flows for no visible gain. Decided 2026-12-08 at the 4.7 checkpoint.
