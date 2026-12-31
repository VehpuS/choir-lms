## ADDED Requirements

### Requirement: Selection controls stay at the top of every scrolling list

In every list of Add and Library that offers selection, the system SHALL keep the row with the select control and, while selection mode is active, the selection bar visible at the top of the screen's scrolling area whenever the list has scrolled past their place, on phone and desktop layouts. This covers browsing and searching Google Drive in Add, and the Library's Files, Tracks, YouTube, Loops, Playlists and Recordings views, playlist detail and tag detail.

#### Scenario: Starting a selection mid scroll

- **WHEN** the user has scrolled one of these lists so that its header row would be above the visible area
- **THEN** that row, with the select control, is shown pinned just under the screen's header, over the list
- **AND** choosing the select control enters selection mode without scrolling, and the selection bar appears pinned with it

#### Scenario: Going back a folder in Drive mid scroll

- **WHEN** the user has scrolled down a Drive folder in Add
- **THEN** the back control and the folder's name stay visible at the top, and choosing back opens the parent folder

#### Scenario: Opening a folder mid scroll

- **WHEN** a folder opened mid scroll replaces the list with a shorter or longer one
- **THEN** the folder row sits in its usual place when the list is at its top, and pins again once the list scrolls past it

#### Scenario: Each screen keeps its own header

- **WHEN** the user changes between Add and Library while either is scrolled
- **THEN** each screen shows only its own header row and selection bar, pinned or in place according to its own scroll

#### Scenario: One set of controls

- **WHEN** the controls are pinned
- **THEN** there is still exactly one select control and one selection bar on that screen and in the accessibility tree

### Requirement: Drive's selection bar sits with its folder row

While selecting in Add, the system SHALL show the selection bar directly under the folder row and breadcrumb, above any status card or search summary, in the same order as the Files view.

#### Scenario: Selecting from Drive search results

- **WHEN** the user enters selection mode on Drive search results
- **THEN** the selection bar appears under the folder row, and the line that sums up the results stays below it, next to the list
