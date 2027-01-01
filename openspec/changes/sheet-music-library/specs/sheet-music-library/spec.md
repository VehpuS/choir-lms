## ADDED Requirements

### Requirement: Sheet music can be saved to the library without a track

The system SHALL let a user save a sheet music file to the library as a file of its own, from Google Drive, from this device (through a Drive folder the user picks) or from a web link, in a library folder. It SHALL store only the link and its settings. It SHALL offer move, rename and remove for it in Files, SHALL include it in backups and folder shares, and SHALL NOT offer it for playback, the queue or playlists.

#### Scenario: Add in a folder

- **WHEN** a user chooses `Add sheet music` in a Files folder and picks a file
- **THEN** the sheet music shows in that folder and in the `Sheet music` view, also after a restart

#### Scenario: Already saved

- **WHEN** a user adds a file that is already in the library
- **THEN** nothing is added and the system names the saved one

#### Scenario: Backup and restore

- **WHEN** a library with saved sheet music is backed up and restored
- **THEN** the sheet music is back in its folder with its settings

#### Scenario: Remove

- **WHEN** a user removes saved sheet music from the library
- **THEN** the file itself and the links on tracks stay

### Requirement: The Library has a Sheet music view

The system SHALL offer a `Sheet music` view that lists sheet music saved in the library, then sheet music that is only on tracks or composites, with each file listed once.

#### Scenario: Saved and on a track

- **WHEN** a file is saved in the library and also linked on two tracks
- **THEN** it shows once, under `In your library`, with `On 2 tracks`

#### Scenario: Only on a track

- **WHEN** a file is linked on one track and not saved in the library
- **THEN** it shows under `Only on tracks` with that track's name

### Requirement: Sheet music on a track can be copied to the library

The system SHALL offer `Copy to library` for sheet music of a track or composite that is not saved in the library, and SHALL let the user pick the folder. The copy SHALL start with the same name, part selection and page layout, and SHALL be independent afterwards.

#### Scenario: Copy

- **WHEN** a user copies a track's sheet music to a folder
- **THEN** it is saved there, and the track keeps its own link

#### Scenario: Change the copy

- **WHEN** a user renames the copy or changes its parts
- **THEN** the track's sheet music is unchanged

### Requirement: Saved sheet music opens with the piano and pitch detection and no track

The system SHALL open saved sheet music in the full-screen viewer without loading or playing a track. While nothing is loaded to play, the viewer SHALL show `Pitch detection` and `Piano` buttons in place of the play button and the `Practice tools` menu, where the platform offers them. While an item is loaded, it SHALL show the play button and the `Practice tools` menu.

#### Scenario: Practise from a score

- **WHEN** nothing is loaded and a user opens saved MusicXML, turns on both tools and sings a note that is in view
- **THEN** the keyboard and the pitch monitor show under the score, and the matching notes and key are marked

#### Scenario: A PDF

- **WHEN** a user opens a saved PDF and turns on both tools
- **THEN** the keyboard and the sung note show, and nothing is marked on the page

#### Scenario: A track is loaded

- **WHEN** a track is playing and a user opens saved sheet music
- **THEN** the track keeps playing and the viewer shows its play button
