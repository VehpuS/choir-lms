## ADDED Requirements

### Requirement: Tools only where the browser offers them

The system SHALL register its tools when the browser provides WebMCP, and SHALL behave exactly as before when it does not, and on iOS and Android.

#### Scenario: A browser without WebMCP

- **WHEN** the app starts in a browser that has no WebMCP
- **THEN** no tool is registered and nothing is logged

### Requirement: Finding items

`find_items` SHALL list tracks, loops, playlists and composites by name, tag or folder, at most 50 at a time, saying how many more there are. Results SHALL be marked as untrusted content and SHALL NOT include access tokens, Drive ids, email addresses or lyrics.

#### Scenario: A large library

- **GIVEN** a library with 200 tracks tagged `alto`
- **WHEN** an agent asks for tracks with that tag
- **THEN** it gets 50 of them and is told that 150 more match

### Requirement: Playing and controlling playback

`play_items` and `control_playback` SHALL do what the app's own controls do, `get_playback` SHALL report what the playback screen shows, and none of them SHALL start a sign-in.

#### Scenario: The browser blocks the first sound

- **WHEN** an agent asks to play a track and the browser has not yet allowed sound
- **THEN** the answer says that the user needs to press Play once

#### Scenario: No Drive session

- **WHEN** an agent asks to play a Drive track that is not kept offline and the user is not signed in
- **THEN** the answer says that the user needs to connect Google Drive, and no sign-in page opens

### Requirement: Making loops, markers and playlists

`create_loop`, `add_markers`, `create_playlist` and `add_to_playlist` SHALL save through the same operations as the app's own controls, SHALL check everything they are given before changing anything, and SHALL answer after the change shows on screen.

#### Scenario: A loop from an agent

- **WHEN** an agent calls `create_loop` for a track with a name, a start and an end
- **THEN** the loop appears under the track and in Loops, like one a person made

#### Scenario: One name matches two tracks

- **WHEN** an agent names an item that two tracks share
- **THEN** nothing changes and the answer lists both with their folders

#### Scenario: One bad entry in a list

- **WHEN** an agent adds three markers and one lies past the end of the track
- **THEN** none is added and the answer names the one that is wrong

### Requirement: Nothing destructive or outward

The system SHALL NOT offer a tool that deletes, renames, moves, replaces, backs up, shares, uploads, imports, records, opens the microphone, changes settings or signs in.

#### Scenario: The list of tools

- **WHEN** a test reads the names of the registered tools
- **THEN** they are exactly the eight this change defines
