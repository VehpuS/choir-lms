## ADDED Requirements

### Requirement: Connect is offered wherever Google Drive is needed

Every surface that says Google Drive must be connected SHALL offer the action that connects it, in the same place. The Library SHALL show its `Connect` banner whether or not anything is saved.

#### Scenario: Add before signing in

- **WHEN** a user who has never connected Google Drive opens `Add`
- **THEN** the card that says to connect Google Drive has a `Connect` button that starts the sign-in

#### Scenario: An empty library

- **WHEN** a user who has never connected Google Drive opens an empty library
- **THEN** the `Connect Google Drive` banner with its `Connect` action is shown

### Requirement: A sign-in that did not finish says why

The system SHALL tell the user why a Google sign-in did not give access, in the account menu and in `Add`, with the next step. It SHALL treat Drive as connected only when it has the access it needs to list files.

#### Scenario: Drive access was not granted

- **WHEN** a user signs in with Google and leaves the Google Drive box unticked
- **THEN** the app says that Google Drive access wasn't given and offers to sign in again
- **AND** it does not show Drive as connected

#### Scenario: The account is not invited

- **WHEN** Google refuses the sign-in because the account is not on the app's list of testers, or the user comes back from Google without signing in
- **THEN** the app says that it is invite-only for now and how to ask for an invite

#### Scenario: The sign-in window was closed or blocked

- **WHEN** the sign-in window is closed by the user or blocked by the browser
- **THEN** the app says which of the two happened, and `Connect` can be pressed again

### Requirement: A root search reaches every file the user can open there

A search from the `Shared with you` root SHALL look inside shared folders, and a search from the `My Drive` root SHALL include files that other people own inside the user's folders. When a search stops before it has looked everywhere, its status line SHALL say so.

#### Scenario: A song inside a shared folder

- **WHEN** a folder is shared with the user, a song named `Alto` sits two folders down in it, and the user searches `alto` from `Shared with you`
- **THEN** the song is in the results with its folder path

#### Scenario: A song someone else owns in the user's folder

- **WHEN** another person added a song to a folder in the user's My Drive and the user searches for it from `My Drive`
- **THEN** the song is in the results

#### Scenario: The search reached its limit

- **WHEN** the search stops at its folder limit without a match
- **THEN** the status line says that only part of the shared folders was searched, and does not say that nothing matched

### Requirement: Every Library view treats an ended Drive session the same way

Files, Tracks, Loops, Playlists and Composites SHALL show an ended or missing Drive session only in the one banner. Rows that need the session SHALL be quiet, SHALL NOT repeat a message, and SHALL stay tappable.

#### Scenario: Files after the session ended

- **WHEN** the Drive session has ended and the user opens Files
- **THEN** rows with no copy on the device show the cloud-slash icon with no message, as in Tracks
- **AND** tapping one starts the sign-in, and the song plays once it is done

#### Scenario: Composites after the session ended

- **WHEN** the Drive session has ended and a composite's stems are not on the device
- **THEN** its row is quiet like the others and does not say that its stems are missing

#### Scenario: A playlist while signed out

- **WHEN** the user plays a playlist whose songs need the session
- **THEN** the app offers to sign in, and does not say that the playlist cannot be played
