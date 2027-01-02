## ADDED Requirements

### Requirement: Saving recovers from a closed storage connection

Every store the web app keeps on the device (offline audio, recordings, score marks, waveforms and prepared composites) SHALL open a new connection when the browser has closed the old one, and SHALL then complete the save or the read.

#### Scenario: The phone slept between two takes

- **WHEN** the browser closes the app's storage connection while the app is in the background, and the user comes back and records a take
- **THEN** the take is saved without a reload

#### Scenario: Storage does not come back

- **WHEN** a save still fails after a new connection was tried
- **THEN** the app keeps the take or the marks in memory, says that they are not saved yet, and offers `Try again`

### Requirement: The app says where the library is kept and that it can be lost

Where the browser may delete the library on its own, the app SHALL say so once, at the first save, with what prevents it. It SHALL ask the browser for persistent storage at the first library save.

#### Scenario: Safari outside the Home Screen

- **WHEN** a user saves the first item in Safari without having added the app to the Home Screen
- **THEN** a note says that Safari can delete the library after a week without a visit, and offers how to add the app to the Home Screen and `Back up to Drive`

#### Scenario: The note was read

- **WHEN** the user has closed the note
- **THEN** it is not shown again for the next saves

### Requirement: An app left open survives a new release

A part of the app that loads on demand SHALL NOT be reported as a problem with the user's file when it is the app that could not load. When a new version has replaced the open one, the app SHALL say so and offer `Reload`. It SHALL NOT reload by itself.

#### Scenario: Opening a score after a release

- **WHEN** the app has been open since before a release and the user opens a score whose engine is no longer on the server
- **THEN** the viewer says that Choir LMS was updated and offers `Reload`, and does not say that the file cannot be read

#### Scenario: The connection dropped

- **WHEN** the same part fails to load and the published version is the one that is open, or cannot be read
- **THEN** the viewer says that it could not load and offers `Try again`, which works once the connection is back

#### Scenario: Something is running

- **WHEN** a new version is found during playback, a recording, an import or an offline save
- **THEN** nothing is interrupted, and the notice says that what is running should finish first

### Requirement: A crash leaves a way forward

When a screen fails to draw, the app SHALL show a message with `Reload` and `Report a problem` in its place instead of a blank page, and SHALL keep the other tabs and the player working where it can.

#### Scenario: One tab fails

- **WHEN** a tab throws while drawing
- **THEN** that tab shows the message and the other tabs and the mini-player still work

### Requirement: A tester can say which version they use and report a problem

Settings SHALL show the app's version and a `Report a problem` action that fills in the version, the browser and the screen size. It SHALL NOT include anything from the library.

#### Scenario: Reporting from Settings

- **WHEN** a user chooses `Report a problem`
- **THEN** a prepared report opens with the version and browser filled in and room to say what happened, and nothing is sent until the user copies it and sends it
