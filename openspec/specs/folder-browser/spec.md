# folder-browser Specification

## Purpose

One folder browser for the mobile rehearsal player: the same navigation, search, states and pickers over the library tree and Google Drive, used by every surface that moves through folders or chooses a destination. Created by archiving change unified-folder-browser.

## Requirements

### Requirement: One folder browser serves every folder-browsing surface

The system SHALL provide one folder browser component used wherever the user moves through folders: Library Files, Add from Drive, moving or copying library items, choosing an import or restore destination, choosing a Drive folder to save into, and choosing a sheet music file from Drive. It SHALL browse either the library tree or Google Drive through the same chrome, states and navigation.

#### Scenario: Same chrome over library and Drive

- **WHEN** a user opens the library move picker and then the Save to Drive folder picker
- **THEN** both show the same navigation bar, breadcrumb, folder rows, loading and empty states
- **AND** neither shows an `Up` button, a `Back to <folder>` row, or a plain text path in place of the breadcrumb

#### Scenario: No surface lists every folder at once

- **WHEN** a user chooses a destination for a Drive import or a bundle import
- **THEN** the system shows one folder level at a time with a breadcrumb
- **AND** it does not show a flat list of every folder's full path or an indented tree of every folder

### Requirement: The folder browser navigates with a back button and a tappable breadcrumb

The folder browser SHALL show a navigation bar with a back action to the parent folder and the current folder's name. Below it, it SHALL show a horizontally scrolling breadcrumb from the root to the current folder, where every segment except the current one opens that folder.

#### Scenario: Jump to an ancestor

- **WHEN** a user is in `Files / Choir 2026 / Spring / Mozart` and taps `Choir 2026` in the breadcrumb
- **THEN** the browser shows `Choir 2026`
- **AND** the back action then goes to `Files`

#### Scenario: At a root

- **WHEN** the browser shows a root
- **THEN** the back action is disabled and announced as `Already at root`

#### Scenario: Several roots

- **WHEN** the source has more than one root, such as `My Drive` and `Shared with me`
- **THEN** the browser shows a root switcher above the navigation bar, with the current root selected
- **AND** a source with one root shows no root switcher

### Requirement: The folder browser searches the current folder and can widen to everywhere

When the source can search, the folder browser SHALL search within the current folder and its subfolders by default and SHALL offer to widen the search to the whole source. At a root, it SHALL search the whole source. Results SHALL show each entry's folder path as its meta line and highlight the matched text. The browser SHALL offer recent search terms and a way back to the results after opening a folder from them.

#### Scenario: Scoped search

- **WHEN** a user in `Spring` searches `ave`
- **THEN** the results line reads `Results for "ave" in Spring and its subfolders`
- **AND** a `Search everywhere` control widens the search to the whole source

#### Scenario: Return to results

- **WHEN** a user opens a folder from search results
- **THEN** the navigation bar offers `Search results`, which returns to the same results

#### Scenario: Incomplete search

- **WHEN** some folders could not be searched
- **THEN** the results line says files may be missing and offers `Search again`

### Requirement: The folder browser shows loading, paging, empty and failure states consistently

The folder browser SHALL show skeleton rows while a folder loads, `Loading more…` while it pages, an empty-folder message for the mode, and, on failure, a message with `Reconnect Drive` when Drive access is missing or `Try again` otherwise.

#### Scenario: Drive access lost while picking

- **WHEN** a Drive listing fails with an authorization error
- **THEN** the browser says Drive access is needed and offers `Reconnect Drive`
- **AND** after reconnecting it reloads the same folder

#### Scenario: Empty folder in a destination picker

- **WHEN** a folder has no subfolders in `pick-folder` mode
- **THEN** the browser says `No folders here` and still offers `<Verb> here` for that folder

### Requirement: The folder picker commits the shown folder with one labeled action

In `pick-folder` mode, the folder browser SHALL offer one primary action, labeled with the verb (`Move here`, `Copy here`, `Add here`, `Save here`, `Import here`), that chooses the folder being shown. Its accessible name SHALL include the folder's name. Tapping a folder row SHALL open it, never choose it. When the shown folder is the item's current folder, the action SHALL say `(current folder)`.

#### Scenario: Move into a subfolder

- **WHEN** a user moving a track opens `Spring` and taps `Move here`
- **THEN** the track moves to `Spring` and the picker closes

#### Scenario: Current folder

- **WHEN** the picker shows the folder the item is already in
- **THEN** the primary action reads `Move here (current folder)`

### Requirement: Picker sheets keep a fixed height with their actions pinned to the bottom

A folder or item picker shown as a sheet SHALL open at one fixed height for every picker and every folder. Its actions (`<Verb> here`, `New folder`, `Cancel`) SHALL be pinned to the bottom of the sheet, above the bottom safe area. The list SHALL fill the space between the chrome and the actions and scroll inside it. Opening a folder, going back, switching roots, searching or showing a state SHALL NOT change the sheet's height or the position of its actions.

#### Scenario: Short folder

- **WHEN** the picker shows a folder with one subfolder
- **THEN** the actions stay at the bottom of the sheet, and the empty space is in the list area above them, not below the actions

#### Scenario: Navigating keeps the buttons in place

- **WHEN** a user opens a folder with 30 subfolders and then goes back to one with 2
- **THEN** the sheet's height and the `Move here` button's position are the same in both

#### Scenario: Primary action in a screen

- **WHEN** the folder browser is embedded in a screen with a primary action, as in import review
- **THEN** that action is pinned to the bottom of the screen in the same way

### Requirement: The folder picker disables destinations that cannot be chosen and says why

The folder picker SHALL disable the primary action for a folder the caller's rule refuses and SHALL show the reason. It SHALL dim a folder row when neither that folder nor anything inside it can be chosen, showing the reason as the row's meta line.

#### Scenario: Move a folder into itself

- **WHEN** a user moving the folder `Spring` opens `Spring` in the picker
- **THEN** `Move here` is disabled with `A folder can't move into itself`

#### Scenario: Shared Drive root

- **WHEN** a user saving to Drive is at `Shared with me`
- **THEN** `Save here` is disabled with `Open a shared folder to save into it`

### Requirement: The folder picker can create a folder

When the source can create folders, the folder picker SHALL offer `New folder`. It SHALL create the folder inside the shown folder and open it, ready for `<Verb> here`. Name conflicts SHALL be reported inline with a suggested name.

#### Scenario: Make a folder and move into it

- **WHEN** a user taps `New folder`, enters `Concert`, and confirms
- **THEN** the picker shows the new empty `Concert` folder
- **AND** `Move here` moves the item into it

### Requirement: The folder picker opens at a useful folder and remembers recent destinations

The folder picker SHALL open at the folder the caller names. Otherwise it SHALL open at the last folder chosen for the same purpose, and otherwise at the first root. It SHALL show up to five recent destinations for that purpose as chips that open the folder without choosing it, and SHALL drop a recent destination that no longer exists.

#### Scenario: Repeat move

- **WHEN** a user moved a track into `Choir 2026 / Spring` and then moves another track
- **THEN** the picker opens at `Spring`, and `Spring` is the first recent chip

#### Scenario: Move and Copy share recent destinations

- **WHEN** a user copied an item into `Warm-ups` and then moves another item
- **THEN** `Warm-ups` is offered as a recent destination in the move picker

#### Scenario: Deleted folder

- **WHEN** a recent destination has been deleted
- **THEN** it is not shown as a chip

### Requirement: The item picker picks only accepted items and explains refusals

In `pick-item` mode, the folder browser SHALL list only items the caller accepts and SHALL state what is hidden. Tapping an accepted item SHALL pick it. When the caller refuses a listed item, such as a duplicate, the browser SHALL say why and stay open.

#### Scenario: Sheet music already added

- **WHEN** a user picks a PDF the track already has
- **THEN** the picker says it is already added and stays open

### Requirement: Browse mode keeps the caller's rows and multi-selection

In `browse` mode, the folder browser SHALL render item rows through the caller so surface-specific controls (playback, Save pill, overflow menu) are kept. It SHALL support the shared multi-selection model with partial folders, covered rows and `Select all`.

#### Scenario: Files keeps its rows

- **WHEN** Files uses the folder browser
- **THEN** track rows keep tap-to-play and their more-options menu

#### Scenario: Selection in Add

- **WHEN** a user selects a Drive folder in Add
- **THEN** rows inside it read as selected with `Included with <folder>`

### Requirement: The folder browser is accessible

The breadcrumb SHALL be a navigation region labeled `Folder path` that marks the current segment. Recent destination chips SHALL be buttons named `Go to <folder>`. A disabled primary action SHALL expose its reason. Loading and result counts SHALL be announced politely. Every control SHALL meet the app's minimum touch target.

#### Scenario: Screen reader on the picker footer

- **WHEN** a screen reader focuses a disabled `Move here`
- **THEN** it announces the folder name, that the action is unavailable, and the reason
