## ADDED Requirements

### Requirement: Playback updates draw only what shows the position

While something plays, an update of the play position SHALL redraw only the parts that show it, such as the seek bar, the time labels and the mini-player's progress.

#### Scenario: A large library during playback

- **WHEN** a song plays while the Library shows 300 saved songs
- **THEN** a position update redraws no library row

### Requirement: Long lists stay quick

Library, Add and Recordings lists SHALL draw the rows near the visible part only, without changing sticky headers, selection, or the place the user scrolled to.

#### Scenario: Selecting in a long list

- **WHEN** a user scrolls far down a list of 300 songs, selects two and scrolls back
- **THEN** both stay selected and the selection header stays at the top throughout

### Requirement: The first start loads what the first screen needs

The app SHALL load rarely used screens and the piano's sounds when they are first needed, and SHALL show a loading state in their place.

#### Scenario: First visit

- **WHEN** someone opens the app for the first time
- **THEN** the Library can be used before the score engines, the recorder and the piano sounds have been downloaded

#### Scenario: First use of the piano

- **WHEN** the piano is opened before its sounds are loaded
- **THEN** the keys show that the sounds are loading, and a key pressed then sounds once they are ready

### Requirement: Saving an import takes the same time for each song

An import's saving time SHALL grow with the number of songs imported and not with the size of the library.

#### Scenario: A large import into a large library

- **WHEN** 300 songs are imported into a library that holds 300
- **THEN** the library is written once per batch, and each finished batch is kept if the import is stopped

### Requirement: The app opens without a connection

After one visit with a connection, the web app SHALL open without one, show the saved library, and play what is kept offline.

#### Scenario: Rehearsal room with no signal

- **WHEN** a user with songs kept offline opens the app with no connection
- **THEN** the library is shown, the songs kept offline play, and the others show that they need a connection

#### Scenario: A new version while the app is open

- **WHEN** a new version is released while the app is open
- **THEN** every part of the open version keeps working until the app is reloaded or opened again
