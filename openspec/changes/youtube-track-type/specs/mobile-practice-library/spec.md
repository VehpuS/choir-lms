## ADDED Requirements

### Requirement: YouTube videos are their own item type

The library SHALL show YouTube videos as their own item type, apart from tracks, with their own icon, view and filter, while keeping the track actions they support.

#### Scenario: A YouTube video in Files

- **WHEN** a folder holds a YouTube video
- **THEN** its row shows the video icon and the `YouTube` badge
- **AND** the `Tracks` view does not list it

#### Scenario: The YouTube view and filter

- **WHEN** the user opens the `YouTube` Library view, or picks `YouTube` in the Files or search filter
- **THEN** every YouTube video in the library is listed, and nothing else

### Requirement: A YouTube track shows a plain track slider

A YouTube track's playback screen SHALL show a plain track slider in place of the waveform, which scrubs and shows markers, with no note about the missing waveform.

#### Scenario: Playing a YouTube track

- **WHEN** a YouTube track plays
- **THEN** the playback screen shows a single line that fills as it plays
- **AND** no text says the waveform is not available

### Requirement: A blocked start says how to start the video

When the browser blocks a YouTube video from starting without a tap, the playback screen SHALL say so at once and say to tap play or the video.

#### Scenario: Safari blocks the start

- **WHEN** a YouTube video is opened and the browser blocks its start
- **THEN** the notice under the player says to tap play or the video
