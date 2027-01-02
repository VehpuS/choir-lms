## ADDED Requirements

### Requirement: Names with numbers sort by number

Every list sorted by name SHALL compare the numbers in names as numbers, in the Library, in Add, and in pickers.

#### Scenario: Numbered parts

- **WHEN** a folder holds `1 Kyrie`, `2 Gloria` and `10 Agnus Dei` sorted by name
- **THEN** they are listed in that order in Add and in the Library

### Requirement: Date added is the day the item was saved

`Date added` SHALL sort by when the user saved the item and not by when its Drive file changed. Items saved before the app kept this date SHALL come after the dated ones, by name.

#### Scenario: An old file saved today

- **WHEN** a user saves a song today whose Drive file last changed two years ago and sorts by `Date added`, newest first
- **THEN** the song is first

### Requirement: The Library remembers where the user was

Going back to a list SHALL return to the same place in it. A reload SHALL open the same view and folder, with the last song in the mini-player, paused.

#### Scenario: Closing a playlist far down the list

- **WHEN** a user scrolls down the playlists, opens one and closes it
- **THEN** the list is where it was before

#### Scenario: Reload during a rehearsal

- **WHEN** a user reloads the app with a folder open and a song paused
- **THEN** the same folder is open and the song is in the mini-player, paused

### Requirement: A removal says what stays

Each action that removes an item SHALL say what is removed and what stays, before it is confirmed, including that the Google Drive file is not touched.

#### Scenario: Removing from a folder

- **WHEN** a user removes a song from a folder and the song is also in another folder
- **THEN** the confirmation says that the song stays in the library and in the other folder

#### Scenario: Removing from the library

- **WHEN** a user removes a song from the library
- **THEN** the confirmation says how many loops and playlist entries go with it, and that the file in Google Drive stays

### Requirement: The Library's most used views are one tap away and the rest are grouped

The view switcher SHALL show `Files`, `Tracks`, `Loops` and `Playlists` as buttons that fit a phone's width without scrolling, and SHALL hold the other views in one `More` menu that shows the name of the open one.

#### Scenario: A view from the menu

- **WHEN** a user opens `Recordings` from `More`
- **THEN** the switcher shows `Recordings` as the open view, and the four buttons stay in place
