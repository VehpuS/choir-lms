## ADDED Requirements

### Requirement: The screen stays on while the app listens

Where the browser allows it, the screen SHALL stay on while pitch detection is listening or a recording is running, also when nothing is playing, and SHALL be allowed to sleep again when it stops.

#### Scenario: A warm-up without a song

- **WHEN** a user sings with pitch detection on, without a song and without touching the phone for five minutes
- **THEN** the screen stays on and listening goes on

#### Scenario: Listening stops

- **WHEN** the user turns pitch detection off
- **THEN** the phone goes to sleep as usual
