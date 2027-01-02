## ADDED Requirements

### Requirement: A search follows the chosen Drive root

When the user switches between `My Drive` and `Shared with you` with words in the search field, the app SHALL search the new root for the same words.

#### Scenario: Switching with a query

- **WHEN** a user searched `alto` in `My Drive` and switches to `Shared with you`
- **THEN** the list shows matches for `alto` in `Shared with you`, or says that there are none

### Requirement: Show in Add points at the song

`Show in Add` SHALL scroll to the song in its folder and mark its row for a moment.

#### Scenario: A song far down its folder

- **WHEN** a user chooses `Show in Add` for a song at the end of a long folder
- **THEN** its row is in view and marked

### Requirement: Adding from the device says where the file goes

An action that adds a file from the device SHALL say, before it is chosen, that the file is saved to the user's Google Drive, and SHALL offer `Connect` when Drive is not connected.

#### Scenario: Not connected yet

- **WHEN** a user who is not connected looks at `From this device`
- **THEN** the option says that it needs Google Drive

### Requirement: The app waits when Google Drive is busy

When Google Drive answers that there were too many requests or that it has a problem of its own, the app SHALL wait and try again before it reports a failure, and SHALL NOT report the file as one the user has no access to.

#### Scenario: Too many requests during an import

- **WHEN** Google Drive refuses a request for too many requests in the middle of a folder import
- **THEN** the import slows down and goes on, and no song is marked as failed for that reason

#### Scenario: It stays busy

- **WHEN** Google Drive is still busy after the last try
- **THEN** the message says that Google Drive is busy and offers `Try again`
