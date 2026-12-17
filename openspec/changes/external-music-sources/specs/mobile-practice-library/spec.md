## ADDED Requirements

### Requirement: Users can add an audio file from their device

The system SHALL let a connected user choose an audio file on their device, upload it to a Google Drive folder they choose, and save it in the rehearsal library as an ordinary Drive track.

#### Scenario: Add a practice track from the device

- **WHEN** a user chooses `From this device` in Add, picks a supported audio file and confirms the Drive folder
- **THEN** the system uploads the file to that folder and saves it as a track that plays, loops, shifts pitch and can be kept offline like any other track

#### Scenario: Unsupported or unreadable file

- **WHEN** the chosen file is not a supported audio type or cannot be read
- **THEN** the system uploads nothing and says which file types it accepts

### Requirement: A track can carry links to its original recording

The system SHALL let a user attach up to 5 links to a saved track's original recording on YouTube, YouTube Music, Spotify, or any https web address, and SHALL show them for the track's loops and adjusted tracks.

#### Scenario: Add a YouTube link

- **WHEN** a user pastes a YouTube, YouTube Music or Spotify link into a track's `Original recording` sheet
- **THEN** the system recognises the service and saves the link with the track

#### Scenario: Listen to the original

- **WHEN** a user chooses `Listen to the original` on a track with a YouTube or Spotify link
- **THEN** the system pauses the practice track and plays the link in the service's official embedded player, with an option to open it in the service's own app

### Requirement: The system does not save copies of streaming-service audio

The system SHALL NOT download, record, cache or extract audio from YouTube, YouTube Music or Spotify, and SHALL NOT play their audio through its own audio graph.

#### Scenario: A streaming link is never downloaded

- **WHEN** a user adds a YouTube, YouTube Music or Spotify link
- **THEN** the system stores only the link and plays it only through the service's own player
