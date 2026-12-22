## ADDED Requirements

### Requirement: Drive session and file access problems are shown once, in one line

The system SHALL tell session-level Drive problems (expired, never signed in) apart from file-level problems (needs access, access removed, not found, offline). A session-level problem SHALL show as one single-line banner above the saved tracks, not as a message on every row. A file-level problem SHALL show as a short label on the affected row only, so a row never needs a second line for it. A saved track whose audio is stored on the device SHALL stay playable and undimmed while the session is disconnected.

#### Scenario: Expired session shows one banner

- **WHEN** the Drive session has expired and the library has saved tracks
- **THEN** one single-line banner reads `Drive disconnected` with a `Reconnect` action, in the warning tone
- **AND** no saved track row repeats a message about the session

#### Scenario: Never signed in shows a neutral banner

- **WHEN** the user has never connected Google Drive and the library has saved tracks
- **THEN** one single-line banner reads `Connect Google Drive` with a `Connect` action, in the neutral tone

#### Scenario: Rows that need the session wait quietly

- **WHEN** the Drive session is disconnected and a saved track has no copy stored on the device
- **THEN** its row is dimmed and shows a cloud-slash icon with no message
- **AND** tapping the row starts reconnecting Drive instead of playing

#### Scenario: Tracks kept on the device still play

- **WHEN** the Drive session is disconnected and a saved track's audio is stored on the device
- **THEN** its row is not dimmed, shows no cloud-slash icon, and plays as usual

#### Scenario: File problems show a short label on the row

- **WHEN** the Drive session is connected and a saved track is unavailable because it needs access, its access was removed, it was not found, or the device is offline
- **THEN** its row shows a one-line label, `Needs access`, `Access removed`, `Not found` or `Offline`, instead of the full sentence
- **AND** no session banner is shown
