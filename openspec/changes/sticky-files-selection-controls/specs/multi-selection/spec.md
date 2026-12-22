## ADDED Requirements

### Requirement: The Files view's selection controls stay at the top while scrolling

In the Library `Files` view, the system SHALL keep the folder header row (with the select control) and, while selection mode is active, the selection bar visible at the top of the Library's scrolling area whenever the list has scrolled past their place, on phone and desktop layouts.

#### Scenario: Starting a selection mid scroll

- **WHEN** the user has scrolled a Files folder so that its header row would be above the visible area
- **THEN** the header row with the select control is shown pinned just under the Library header, over the list
- **AND** choosing the select control enters selection mode without scrolling, and the selection bar appears pinned with it

#### Scenario: Using the selection bar mid scroll

- **WHEN** selection mode is active and the list is scrolled past the selection bar's place
- **THEN** the selection count, `Select all` or `Deselect all`, and `Cancel` stay visible and usable at the top

#### Scenario: Back at the top

- **WHEN** the user scrolls back so the header row's own place is visible
- **THEN** the header row and selection bar sit in their usual place in the list, and the list does not jump

#### Scenario: One set of controls

- **WHEN** the controls are pinned
- **THEN** there is still exactly one select control and one selection bar on screen and in the accessibility tree
