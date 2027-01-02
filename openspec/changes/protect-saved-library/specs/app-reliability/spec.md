## ADDED Requirements

### Requirement: Library data that cannot be read is kept and reported

When a stored part of the library cannot be read, the app SHALL keep the stored text aside, SHALL tell the user which part is affected and that their Google Drive files are safe, and SHALL offer to restore from a backup.

#### Scenario: A damaged playlist store

- **WHEN** the stored playlists cannot be parsed
- **THEN** songs, loops and folders still load, a message says that the playlists could not be read, and the stored text is still on the device
- **AND** the message offers `Restore from a backup` and `Download the damaged data`

### Requirement: A library that failed to load is not shown as empty

The app SHALL tell a failed load from an empty library, and SHALL NOT save on top of a library it has not read.

#### Scenario: Reading fails

- **WHEN** the browser refuses the read of the saved songs
- **THEN** the Library says that it could not open the saved library and offers `Try again`, and does not show the empty state for a new user

#### Scenario: Saving while the load has failed

- **WHEN** the load has failed and the user saves a song from Add
- **THEN** the save waits for the library to load, and nothing that was stored is replaced

### Requirement: Two open tabs do not undo each other

A save SHALL change only what the user changed, on top of what is stored at that moment, and a change made in one open tab SHALL appear in the others.

#### Scenario: One playlist, two tabs

- **WHEN** the same playlist is open in two tabs, a song is added in the first and the playlist is renamed in the second
- **THEN** the stored playlist has the new name and the added song

#### Scenario: The other tab catches up

- **WHEN** a song is saved in one tab
- **THEN** it appears in the other tab's library without a reload, and that tab keeps its open folder and what it is playing
