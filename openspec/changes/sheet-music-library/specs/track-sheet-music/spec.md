## MODIFIED Requirements

### Requirement: Sheet music opens only in full screen and is rendered as music

The system SHALL open a sheet music source only in a full-screen viewer, reached from the `Sheet music` manager sheet or the Library, and SHALL show: PDF sources as rendered pages; MusicXML (`.musicxml`, `.xml`, `.mxl`) sources as rendered staves; and MIDI sources as staves notated from the file. The viewer SHALL provide a close control, a switcher between the track's sources, zoom, and, while an item is loaded to play, a play/pause control so playback stays reachable; while nothing is loaded it SHALL show the `Pitch detection` and `Piano` buttons in that place. It SHALL keep the screen awake while open.

#### Scenario: Open a PDF

- **WHEN** a user taps `View` on a PDF source
- **THEN** the full-screen viewer shows the PDF's pages and closing it returns to the previous screen with playback unchanged

#### Scenario: Open MusicXML

- **WHEN** a user opens a MusicXML source
- **THEN** its staves are rendered as notation, not as a picture of a file or as text

#### Scenario: A phone held sideways

- **WHEN** the viewer is open on a short screen, such as a phone in landscape
- **THEN** the close, zoom, and play/pause controls sit beside the score and the source and part chips share one row, so the score keeps most of the screen's height, and turning the phone while the viewer is open keeps the file, zoom, and chosen parts

#### Scenario: Staves scroll sideways

- **WHEN** a user opens a MusicXML or MIDI source
- **THEN** its staves are one continuous line that scrolls horizontally, not lines wrapped to the screen width

#### Scenario: Open MIDI

- **WHEN** a user opens a MIDI source
- **THEN** staves notated from the MIDI are shown, through the same renderer and part filter as MusicXML, with no label marking them as converted

#### Scenario: Switch between sources

- **WHEN** a track has `Full score` and `Alto part` and the user switches source in the viewer
- **THEN** the other source loads in place, with its own saved part selection

#### Scenario: No preview on the playback screen

- **WHEN** a track with sheet music plays
- **THEN** the playback screen and the mini-player show no sheet music section, preview, or control

#### Scenario: Nothing loaded to play

- **WHEN** a user opens a source while no item is loaded
- **THEN** the viewer shows `Pitch detection` and `Piano` buttons and no play button
