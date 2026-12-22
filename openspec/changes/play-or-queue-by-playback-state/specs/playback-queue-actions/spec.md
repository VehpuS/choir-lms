## ADDED Requirements

### Requirement: Queue actions appear only when there is a queue to join

The system SHALL offer `Play next`, `Add to queue` and `Queue playlist` only while something is playing (an item is loaded in the player, playing or paused). While nothing is playing, a surface that has its own play control SHALL leave them out. Every bulk-action bar SHALL offer `Play` on the bar, with `Play next` and `Add to queue` first in its overflow while something is playing.

#### Scenario: Row menus with a play control leave out the queue actions

- **WHEN** nothing is playing and the user opens the menu of a saved track, loop or composite row, a Recents row, or a recording row
- **THEN** the menu shows no `Play next`, `Add to queue` or `Queue playlist`
- **AND** the row's play control (its play button, or the recording menu's `Play`) starts the item

#### Scenario: Queue actions return once something plays

- **WHEN** something is playing and the user opens one of those menus
- **THEN** it offers `Play next` and `Add to queue` (or `Queue playlist` for a Recents playlist row) where they apply, with the existing queue behavior

#### Scenario: Bulk bars offer Play while nothing is playing

- **WHEN** nothing is playing and the user has a selection in a Library list view or the `Recordings` view
- **THEN** the bulk-action bar offers `Play` and does not offer `Play next` or `Add to queue`
- **AND** `Play` is disabled with the reason when the selection has nothing playable

#### Scenario: Bulk Play starts the selection as a new queue

- **WHEN** the user applies `Play` to a selection
- **THEN** the system expands folders and playlists and asks the playlist and repeat questions as the other playback actions do
- **AND** starts a new queue of the effective items in display order, beginning with the first
- **AND** the confirmation states how many items play and how many could not be used

#### Scenario: Bulk bars keep Play on the bar while something plays

- **WHEN** something is playing and the user has a selection
- **THEN** the bulk-action bar still shows `Play` among its visible actions
- **AND** `Play next` and `Add to queue` are both in the bar's overflow, at its top (after only `Make composite…` when it is offered and not emphasised)
- **AND** `Play` replaces the current queue with the selection
