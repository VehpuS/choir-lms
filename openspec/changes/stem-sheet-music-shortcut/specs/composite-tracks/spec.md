## ADDED Requirements

### Requirement: A stem's options offer its sheet music

The stem options sheet SHALL offer the sheet music of the stem's library track when that track has any, without stopping playback.

#### Scenario: One file

- **WHEN** a stem's track has one sheet music file and the user opens that stem's options
- **THEN** the sheet shows `View sheet music`
- **AND** pressing it opens that file in the full-screen viewer while playback continues

#### Scenario: Several files

- **WHEN** a stem's track has more than one sheet music file
- **THEN** the sheet shows a sheet music row that lets the user choose which file to view

#### Scenario: No sheet music

- **WHEN** a stem's track has no sheet music, or the track is missing
- **THEN** the sheet shows no sheet music row

#### Scenario: Back to the mix

- **WHEN** the user closes the viewer opened from a stem's options
- **THEN** the playback sheet is shown again and playback has not stopped
