## ADDED Requirements

### Requirement: A saved song keeps what the user gave it

Refreshing a saved song from Google Drive SHALL change only what comes from Drive. Its name, tags, intro, markers, lyrics, sheet music and original recording links SHALL stay as the user left them, in every view and in the player.

#### Scenario: Renamed song with its folder open

- **WHEN** a user renames a saved song, opens its Drive folder in `Add`, and plays it
- **THEN** the row, the mini-player, the full player, the loop editor and the Tracks view all show the new name

#### Scenario: Editing after the refresh

- **WHEN** the user then adds a tag to that song and reloads the app
- **THEN** the song still has the name the user gave it, its intro and its original recording links

### Requirement: Library search matches words in any order

Library search SHALL find an item when every word of the query is somewhere in the text it searches, in any order, ignoring case and accents. Each matched word SHALL be highlighted.

#### Scenario: Two words that are apart

- **WHEN** a song is named `The Seal Lullaby - Tenor` and the user searches `seal tenor`
- **THEN** the song is found and both words are highlighted

#### Scenario: Accents

- **WHEN** a song is named `Fauré Requiem` and the user searches `faure`
- **THEN** the song is found

#### Scenario: Opening search

- **WHEN** the user presses `Search` in Library or Add
- **THEN** the cursor is in the search field and typing works at once

### Requirement: The Tracks view says when it has nothing to show

The Tracks view SHALL show an empty state whenever it has no rows, based on what it lists and not on everything that is saved.

#### Scenario: Only YouTube songs are saved

- **WHEN** the library holds a YouTube song and no other track
- **THEN** the Tracks view says that it has no audio tracks yet and points to the YouTube view and to `Add`

### Requirement: Edits made while an import runs are kept

Changes that the user makes to the library while an import, a move or another save is running SHALL be kept, and so SHALL everything the import saves.

#### Scenario: A marker added during an import

- **WHEN** a Drive import is saving songs and the user adds a marker to a song that was already saved
- **THEN** after the import the marker is there and every imported song is there
