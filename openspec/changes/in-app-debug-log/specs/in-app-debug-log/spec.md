## ADDED Requirements

### Requirement: Record a debug log

The app SHALL record a timestamped log of what it does while the person has turned recording on, and SHALL record nothing while it is off.

#### Scenario: Recording is off

- **WHEN** recording is off
- **THEN** nothing is written to the log

#### Scenario: Recording is turned on

- **WHEN** a person turns recording on in Settings > Debug log
- **THEN** the app records events with their time, area and details, and shows how many it holds

#### Scenario: Recording survives a reload

- **WHEN** the app is closed and opened again while recording was on
- **THEN** recording is still on and the earlier events are still in the log, kept apart from the new session's

### Requirement: Marks on the same timeline

While recording, the app SHALL let a person mark what they hear or see at that moment, from any screen.

#### Scenario: A mark while listening

- **WHEN** a person presses `Sound is thin` in the bar while a track plays
- **THEN** a mark event with that label and the current time is in the log

#### Scenario: The bar only shows while recording

- **WHEN** recording is off
- **THEN** the mark bar is not shown

### Requirement: Take the log with them

A person SHALL be able to download the log as a file and copy it as text, and the log SHALL describe the device and the audio setup it came from.

#### Scenario: Download

- **WHEN** a person presses `Download log`
- **THEN** they get a JSON file with a header (user agent, display mode, the audio session type, audio contexts and the devices the browser lists) and the events

#### Scenario: Copy

- **WHEN** a person presses `Copy log`
- **THEN** the same JSON is on the clipboard, or the page offers it to select when the browser refuses

#### Scenario: Share on a phone running the native app

- **WHEN** a person presses `Share log` in the native app
- **THEN** the system share sheet opens with the log as text, cut to the newest events that fit, with the number left out in the log and on the page

#### Scenario: A header source fails

- **WHEN** one source of header information fails
- **THEN** the log is still produced, with the failure recorded in place of that source

### Requirement: Errors and the page's life are always in the log

While recording, the app SHALL log page errors, unhandled rejections and when the page is hidden, shown, frozen or resumed.

#### Scenario: A page is hidden

- **WHEN** the app is sent to the background while recording
- **THEN** a hidden event is in the log, and a shown event when it returns

### Requirement: Drive and library events are in the log

While recording, the app SHALL log the Google sign-in's state and steps, Drive folder and search loads, adding Drive files to the library, and keeping files offline, without names, Drive ids, the search text, the account or the session's token.

#### Scenario: The session runs out while browsing Drive

- **WHEN** Drive refuses the session while a folder loads
- **THEN** the log shows the load failing with the session refused, the session marked expired, and the sign-in's new state

#### Scenario: A file cannot be kept offline

- **WHEN** a file in a save fails
- **THEN** the log shows the failure's reason, the file by a short hash of its id and no name

### Requirement: The log holds no audio and no names

The log SHALL NOT contain audio, track, file, playlist or folder names, Drive ids, email addresses or text the person typed.

#### Scenario: A track plays

- **WHEN** a track plays while recording
- **THEN** its events identify it by the app's opaque item id only

### Requirement: Audio playback quality can be diagnosed from the log

While recording, the app SHALL log the audio session type with the reason it changed, the microphone opening and closing, the player each track is on and every hand-over between players with the inputs the rule saw, preparing and fallbacks, audio context states, and the media element's events.

#### Scenario: Pitch detection is turned on during a track

- **WHEN** pitch detection is turned on while a track plays
- **THEN** the log shows the session type change, the microphone opening, the hand-over decision and the player the track ended on, in order

### Requirement: The log cannot slow the app

Recording SHALL NOT make the app unresponsive, whatever writes to the log.

#### Scenario: A writer floods the log

- **WHEN** more than 300 events are written in one second
- **THEN** the rest are dropped and counted, and one event says how many were skipped

#### Scenario: The sampler runs for a long recording

- **WHEN** recording runs for minutes
- **THEN** one sample timer is running, and the number of events written stays steady
