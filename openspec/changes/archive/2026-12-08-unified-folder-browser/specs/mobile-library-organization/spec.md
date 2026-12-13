## ADDED Requirements

### Requirement: Library destination choices use the folder browser

Moving or copying Files items (one row or a bulk selection), and choosing the destination for a Drive import or a bundle import, SHALL use the folder picker over the library tree. Today's guardrails SHALL be kept: no move into a selected folder or its descendants, name conflicts with a suggested name, and the import's mode choice.

#### Scenario: Row move uses the picker

- **WHEN** a user chooses `Move` from a Files row menu
- **THEN** the folder picker opens at the row's folder with `Move here (current folder)`
- **AND** it is not an options menu of `Back to …` and subfolder rows

#### Scenario: Bulk move blocks selected folders

- **WHEN** a user bulk-moves a selection that includes `Spring`
- **THEN** `Spring` and its subfolders cannot be chosen, and the picker says why

#### Scenario: Import review destination

- **WHEN** a user reviews a Drive import
- **THEN** the destination section shows an embedded folder browser, with the chosen folder's full path shown above the import action

### Requirement: Items added from Drive can be moved straight away

After adding Drive tracks to the library from Add, the system SHALL offer to move them to a library folder without leaving Add. It SHALL also let the user choose the destination before saving. This SHALL NOT apply to sheet music added to a track from Drive, which is not a library file.

#### Scenario: Move after a single save

- **WHEN** a user taps `Save` on a Drive file in Add
- **THEN** a toast says `Saved to Library` and offers `Move…` and `Open`
- **AND** `Move…` opens the library folder picker at the last destination used for moves
- **AND** choosing `Move here` moves the new Files entry there, and the toast confirms with `Moved to <folder>` and `Open`

#### Scenario: Save to a chosen folder

- **WHEN** a user long-presses `Save`, or chooses `Save to…` from the row menu
- **THEN** the library folder picker opens with `Save here`
- **AND** the file is saved directly into the chosen folder

#### Scenario: Move after a bulk import

- **WHEN** a Drive import finishes and created items at the destination's top level
- **THEN** the completion offers `Move N items…`
- **AND** moving them keeps folders with their contents and reports conflicts as a Files bulk move does
- **AND** after `Retry failed` or `Resume import`, the offer covers what every run of the import created there, until the review is dismissed
- **AND** the completion confirms the move as Files does, with `Undo` and `Open <folder>`

#### Scenario: Sheet music is not offered a move

- **WHEN** a user adds sheet music to a track from Google Drive
- **THEN** no `Saved to Library` toast, `Move…` or `Save to…` is offered, because sheet music belongs to the track and is not a Files item

#### Scenario: Two-tap repeat

- **WHEN** a user saved and moved a file to `Spring` and then saves another file
- **THEN** `Move…` opens at `Spring`, so `Move here` completes the move
