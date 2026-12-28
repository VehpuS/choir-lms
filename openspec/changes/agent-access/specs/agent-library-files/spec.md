## ADDED Requirements

### Requirement: The library file is documented for agents

The system SHALL serve a page that describes the shared-library file an agent can write: its name and type, each kind of entry, the required fields, and one complete example. The tests SHALL fail when the page and the parser disagree.

#### Scenario: The example is valid

- **WHEN** the tests parse the page's example with the app's own parser
- **THEN** it is accepted and nothing is dropped

#### Scenario: A field stops being required

- **WHEN** the page lists a field as required and the parser accepts an entry without it
- **THEN** a test fails and names the field

### Requirement: A file written by an agent can be imported

The system SHALL list, in `Import shared library`, a file in the user's Drive that follows the documented name and type, even when it was not written by the app, and SHALL preview it before adding anything.

#### Scenario: A concert folder prepared by an agent

- **GIVEN** a file in the user's Drive written from the documented format, with a folder, two tracks, a loop and a playlist
- **WHEN** the user opens `Import shared library` and picks it
- **THEN** the preview counts two tracks, one loop and one playlist
- **AND** nothing is added until the user confirms, and then it is added in a new folder

### Requirement: Importing a file from the device

On the web, `Import shared library` SHALL also offer a file from the device, with or without a Google Drive session. It SHALL preview and add that file exactly as one from Drive, and SHALL NOT offer to replace the library with it.

#### Scenario: Not signed in

- **GIVEN** a user with no Google Drive session and a file on the device with three YouTube tracks and a playlist
- **WHEN** the user imports it from the device
- **THEN** the tracks and the playlist are added in a new folder and can be played, and no sign-in is asked for

#### Scenario: Drive tracks before connecting

- **GIVEN** a file on the device with a Google Drive track, and no Drive session
- **WHEN** the user opens the file
- **THEN** the preview says that access to the Drive file could not be checked, and the user can still add it

#### Scenario: Some other file

- **WHEN** the user picks a file that is not a Choir LMS library file
- **THEN** the app says so and nothing changes

### Requirement: Dropped details are reported

When a file is read, the system SHALL count the details it could not read inside an entry it kept (markers, lyrics, sheet music, original-recording links and intros), and the import preview SHALL show that some were left out.

#### Scenario: A marker without a required field

- **GIVEN** a file whose track has two markers, one of them missing a required field
- **WHEN** the user picks the file
- **THEN** the preview says that one detail could not be read, and the track keeps the other marker

### Requirement: A skill for using the app

The project SHALL publish an Agent Skill, `choir-lms`, that explains how to prepare a library file, how to use the app in the user's browser, and what the app cannot do. Each version SHALL be served at its own address and SHALL never change after release.

#### Scenario: The text changes

- **WHEN** the skill's text changes and its version does not
- **THEN** a test fails

#### Scenario: Steps left to the user

- **WHEN** an agent follows the skill
- **THEN** it is told that the user signs in to Google themselves, that the stored access token is never read, and that it must not replace, delete or clear anything in the library
