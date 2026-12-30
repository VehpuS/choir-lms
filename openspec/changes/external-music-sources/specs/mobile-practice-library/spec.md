## ADDED Requirements

### Requirement: Users can add an audio file from their device

The system SHALL let a connected user choose an audio file on their device, upload it to a Google Drive folder they choose, and save it in the rehearsal library as an ordinary Drive track.

#### Scenario: Add a practice track from the device

- **WHEN** a user chooses `Add from this device` in a library folder, picks a supported audio file and confirms the Drive folder
- **THEN** the system uploads the file to that Drive folder and saves it in the library folder as a track that plays, loops, shifts pitch and can be kept offline like any other track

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

- **WHEN** a user adds a YouTube, YouTube Music or Spotify link or YouTube track
- **THEN** the system stores only the link and plays it only through the service's own player

### Requirement: Users can add a YouTube video as a track

The system SHALL let a user paste a YouTube or YouTube Music link from a Files folder (`Add from YouTube`) and save the video as a YouTube track that can be filed, tagged, searched, queued, added to playlists, and given loops, markers, lyrics, sheet music and original links like any other track.

#### Scenario: Add from a YouTube link

- **WHEN** a user pastes a YouTube or YouTube Music video link into `Add from YouTube` in a Files folder and saves it
- **THEN** the system saves a YouTube track named after the video and shows it with a `YouTube` badge

#### Scenario: Not a video link

- **WHEN** the pasted text is not a YouTube or YouTube Music video link
- **THEN** the system saves nothing and says which links it accepts

### Requirement: YouTube tracks play through YouTube's own player

The system SHALL play a YouTube track only through YouTube's official embedded player, kept visible and unmodified at no less than 200 by 200 px, with play, pause, seek, the speeds the video offers, repeat, loops and marker jumps. The system SHALL NOT offer pitch shift, the waveform, intros, recording, composite stems, offline keeping or background and lock-screen playback for a YouTube track, and SHALL say why where each control would be, except the waveform, which a plain track slider replaces (`youtube-track-type`).

#### Scenario: Practise a loop on a YouTube track

- **WHEN** a user plays a loop of a YouTube track
- **THEN** the video plays from the loop start and returns to it at the loop end, within a quarter of a second

#### Scenario: Pitch is not offered

- **WHEN** a YouTube track is playing
- **THEN** the pitch control is unavailable and says that YouTube does not let the app change a video's sound

#### Scenario: Leaving the app pauses it

- **WHEN** the app goes to the background while a YouTube track plays (minimizing the playback screen keeps it in a small player, `youtube-small-player`)
- **THEN** the video pauses

#### Scenario: Video cannot be embedded

- **WHEN** a YouTube track's video is removed, private, or its owner does not allow embedding
- **THEN** the system marks the track unavailable with the reason and offers `Open in YouTube`
