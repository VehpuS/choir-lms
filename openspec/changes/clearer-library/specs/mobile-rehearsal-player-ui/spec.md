## ADDED Requirements

### Requirement: The interface uses one plain word for each thing

Labels and messages SHALL use the words agreed in `docs/design-context.md`, one for each thing, and SHALL NOT use words from the code or the project's planning.

#### Scenario: The account menu

- **WHEN** a signed-in user opens the account menu
- **THEN** it shows the address of the Google account in use, `Sign out`, and `Sign in again` when the session has ended

#### Scenario: One name for the intro

- **WHEN** a song's menu, its sheet and the player refer to what plays before the song
- **THEN** all of them call it `Intro`

### Requirement: Items and dates look the same everywhere

Saved items of every kind SHALL use the same row, and dates SHALL use one format across Library, Add, Recents, tags and recordings.

#### Scenario: Loops beside tracks

- **WHEN** a user switches from `Tracks` to `Loops`
- **THEN** loops are rows with the same height, icon place and menu place as tracks

### Requirement: A right-to-left name does not move its row

In a list, the icon, the name, the details and the controls SHALL keep their places whatever the direction of the name, and only the text inside SHALL follow its own direction.

#### Scenario: Hebrew and English names together

- **WHEN** a folder holds songs with Hebrew and with English names
- **THEN** all names start at the same side, next to their icons, and each reads in its own direction

### Requirement: The player keeps its place and can be closed

The full player SHALL keep its height while a song is prepared, and the mini-player SHALL offer a way to close it, which stops playback and keeps the queue's playlist as it is.

#### Scenario: Preparing a song

- **WHEN** a song is being prepared in the full player
- **THEN** the play button does not move when the preparation ends

#### Scenario: Done listening

- **WHEN** a user closes the mini-player
- **THEN** playback stops and the mini-player goes away until something is played again

### Requirement: A video that cannot play offers only what works

When YouTube does not allow a video to play in the app, the player and the mini-player SHALL say so, SHALL offer `Open in YouTube`, and SHALL NOT show controls that do nothing.

#### Scenario: Blocked by its owner

- **WHEN** a user plays a YouTube song whose owner does not allow it to play in other sites
- **THEN** the player says so and offers `Open in YouTube`, and there is no Play, skip or seek control for it
- **AND** its state is not `Paused`

#### Scenario: In a queue

- **WHEN** such a video is next in a playlist
- **THEN** the playlist goes on with the song after it and says which one was skipped

### Requirement: Wide windows keep lists readable

On a wide window, lists and forms SHALL have a limited width, and exactly one tab SHALL be marked as open, whatever practice tool is showing.

#### Scenario: Piano open on a computer

- **WHEN** the piano is open over the Library on a 1440 px wide window
- **THEN** only `Library` is marked as the open tab, and a row's controls are close to its name
