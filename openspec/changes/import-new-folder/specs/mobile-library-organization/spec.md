## MODIFIED Requirements

### Requirement: Library destination choices use the folder browser

Moving or copying Files items (one row or a bulk selection), and choosing the destination for a Drive import or a bundle import, SHALL use the folder picker over the library tree, with `New folder`. Today's guardrails SHALL be kept: no move into a selected folder or its descendants, name conflicts with a suggested name, and the import's mode choice.

#### Scenario: Row move uses the picker

- **WHEN** a user chooses `Move` from a Files row menu
- **THEN** the folder picker opens at the row's folder with `Move here (current folder)`
- **AND** it is not an options menu of `Back to …` and subfolder rows

#### Scenario: Bulk move blocks selected folders

- **WHEN** a user bulk-moves a selection that includes `Spring`
- **THEN** `Spring` and its subfolders cannot be chosen, and the picker says why

#### Scenario: Import review destination

- **WHEN** a user reviews a Drive import
- **THEN** the library's folder browser fills the screen, with the shown folder's full path above the rows and `New folder` under them
- **AND** `Import here` imports into the folder shown

## ADDED Requirements

### Requirement: The Drive import review keeps its summary in reach

The Drive import review SHALL keep what the import will do in view without scrolling, whatever folder is shown. On an upright phone or a narrow window it SHALL say it in one line in a fixed bar above `New folder`, which opens and closes the details: the counts, the folder structure choice when a folder is selected, and the selected items with a button to remove each. On a wide window and on a phone on its side it SHALL show those details beside the folders instead of the bar.

#### Scenario: Read the details

- **WHEN** a user presses the summary bar
- **THEN** the details take the place of the folders, and the bar, `New folder` and `Import here` keep their position
- **AND** pressing the bar again, Escape or Back shows the folders again, at the same folder

#### Scenario: Name a folder while the details are open

- **WHEN** a user presses `New folder` with the details open
- **THEN** the details close and the new folder is named inside the folder shown

#### Scenario: The summary is being calculated

- **WHEN** the destination, the folder structure or the selection changes
- **THEN** the bar says that the summary is being calculated, and `Import here` stays in view, disabled, until it is ready

#### Scenario: The summary cannot be calculated

- **WHEN** the plan fails
- **THEN** the bar says so with the reason, and `Import here` stays disabled
