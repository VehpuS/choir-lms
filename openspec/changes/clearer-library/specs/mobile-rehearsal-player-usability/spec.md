## MODIFIED Requirements

### Requirement: Playlist detail prioritizes playback and lightweight management

The system SHALL present playlist detail as playback-first by default, with destructive and structural management actions available through concise, low-friction row interactions.

#### Scenario: Playlist detail foregrounds playback intent

- **WHEN** a user opens playlist detail
- **THEN** the system shows playback actions and current running order before secondary management controls such as rename or delete playlist

#### Scenario: Playlist detail fresh-start playback uses icon-first ordered and shuffle actions

- **WHEN** a user views playlist detail playback controls
- **THEN** the system exposes ordered and shuffle start actions as icon-first controls with visible mode labels
- **AND** the UI does not render text-labeled `Play ordered` or `Shuffle play` buttons in playlist detail
- **AND** selecting either control starts playback for that playlist in the chosen queue mode without leaving playlist detail
- **AND** if ordered or shuffle playback for that playlist is already active, the current queue mode remains visually distinguishable in the control row

#### Scenario: Playlist cards expose immediate playback entry

- **WHEN** a user views saved playlist cards in Library
- **THEN** each card provides a top-level icon-only play action that starts playback for that playlist without first opening playlist detail
- **AND** the card preserves `Open playlist` as a separate detail-navigation action

#### Scenario: Playlist creation opens from the Playlists section header

- **WHEN** a user views the Playlists section in Library
- **THEN** the section header exposes a right-aligned `+` action for creating a new playlist
- **AND** selecting that action opens a modal with playlist name input and create/cancel controls
- **AND** playlist creation does not rely on a persistent component anchored to the bottom of the Library screen

#### Scenario: Playlist card rename stays in Library context

- **WHEN** a user chooses `Rename playlist` from a saved playlist card overflow menu in Library
- **THEN** the system opens the rename flow without navigating into playlist detail
- **AND** after submit or cancel, the user remains in the Library surface with their current list context preserved

#### Scenario: Playlist item removal is fast and recoverable

- **WHEN** a user removes a playlist item from the default playlist detail mode
- **THEN** the system removes the item using a low-friction row interaction and shows undo feedback without leaving the playlist detail screen

#### Scenario: Playlist detail rows expose always-available reorder controls

- **WHEN** a user views playlist detail rows
- **THEN** each row exposes a default-visible drag handle that follows iOS reorder conventions
- **AND** each row places a standard play or pause control immediately after the drag affordance
- **AND** the trailing side holds only the overflow trigger, so that the item's name keeps the width
- **AND** the system does not require a separate edit mode to access reorder controls

#### Scenario: Playlist detail row overflow keeps lower-frequency actions secondary

- **WHEN** a user opens the overflow menu for a playlist detail row
- **THEN** the menu includes `Move up`, `Move down`, `Move to position` and `Remove from playlist`, with `Move up` and `Move down` left out at the ends of the list
- **AND** `Move to position` appears before `Remove from playlist`
- **AND** destructive remove appears last instead of as a separate top-level row control

#### Scenario: Playlist detail row move to position uses the same bounded control as queue rows

- **WHEN** a user chooses `Move to position` for a playlist detail row
- **THEN** the system opens the same modal and one-based slider treatment used by queue-row move-to-position
- **AND** the slider is bounded from playlist position `1` through the last available playlist position
- **AND** confirming the modal moves the selected item to that playlist position without leaving playlist detail or restarting active playback

#### Scenario: A long name on a phone

- **WHEN** a playlist item's name ends with the voice part and the phone is 390 px wide
- **THEN** the row shows the name on up to two lines, with the voice part visible
