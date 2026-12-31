## Why

Every folder picker can make a new folder except the two that choose where an import goes: the review of a Google Drive import, and the destination step for a shared library, a library file from the device, or a backup added to the library. The user has to leave the import, make the folder in Files, and start again.

The Drive review has a second problem. It stacks the selected items, a small folder list, the folder structure choice and the import summary in one long scroll, so the summary is out of view while the destination is chosen, and a `New folder` button there would not sit where every other picker has it.

The user asked (2026-12-29) for folder creation in the import flows, and (2026-12-31) for the Drive review to keep its summary in reach without scrolling. They approved the library and backup mock and chose design A, the fixed summary, for the Drive review.

## What Changes

- **Drive import review:** the library's folder browser fills the screen, with `New folder` under it as in the Move sheet. A fixed summary bar above `New folder` says what the import will do in one line. Pressing it swaps the folders for the details (counts, folder structure, selected items) and back; the buttons do not move. On a wide window and on a phone on its side the details stay open beside the folders, with no bar.
- `Confirm import` becomes `Import here`, the wording every folder picker uses. It stays in view, disabled, while the summary is calculated or a folder is being made.
- **Shared library, device file and backup imports:** `New folder` in the destination step.
- That step's note names the folder the import makes for itself (`Imported <name> <date>`), so it does not read as the `New folder` under it.
- A folder made while choosing is kept if the import is then cancelled, as in every other picker.

## Capabilities

### Modified Capabilities

- `folder-browser`: a picker that is part of a screen offers `New folder` too, and fills the screen.
- `mobile-library-organization`: the Drive import review's layout and summary bar.
- `mobile-rehearsal-player-ui`: the action's new name.
- `library-share-import` (change `library-bundle-share-backup`): making a folder in the destination step, and the note that names the import's own folder.

## Impact

- `library/components/folder-browser/picker/`: `EmbeddedFolderPicker` fills its container and makes folders; the part of the picker's flow that makes a folder is shared (`use-new-folder-actions.ts`).
- `screens/drive-import-review/`: new `review-body`, `review-details`, `summary-bar`.
- `library/bundle/`: the destination step makes folders (`create-destination-folder.ts`).
- `library/saved-rehearsal-library/create-library-folder.ts`: Files and the bundle imports create a folder the same way.
- `audio-library-runtime`: the import planner exports the name it gives the import's folder.
- No new dependency and no change to stored data.
