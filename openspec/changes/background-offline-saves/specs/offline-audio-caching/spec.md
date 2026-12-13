## ADDED Requirements

### Requirement: Keeping many files offline shows its progress

The system SHALL, while it keeps a selection, folder, composite or recording offline, show how many files are kept of the total, the bytes downloaded of the total in human-readable units, the files downloading now, and how many failed so far. When the sizes are known and the save has run long enough to measure, it SHALL show an estimate of the time left. A file with no known size SHALL make the total read as `at least` until its size is known. The progress SHALL be exposed to assistive technology as a progress bar with a value. When the save ends, the system SHALL say how many files were kept, how many failed and why, naming up to five failed files.

#### Scenario: Progress while files download

- **WHEN** the user keeps three files of 2 MB each offline and the first has finished
- **THEN** the view reads `1 of 3 files` and `2.0 MB of 6.0 MB`, and names the files downloading now

#### Scenario: Time left

- **WHEN** a save of known sizes has run for more than five seconds at a steady rate
- **THEN** the view shows an estimate such as `About 4 min left`

#### Scenario: A file fails

- **WHEN** one of the files cannot be downloaded (Drive answers 404)
- **THEN** the others are still kept, the view counts `1 failed`, and the finish names that file and says it could not be downloaded

### Requirement: A save can be stopped

The system SHALL let the user stop a save while it runs. Stopping SHALL cancel the files downloading and the files not started, SHALL keep the files already kept, and SHALL NOT cancel a download that playback still needs.

#### Scenario: Stop part way

- **WHEN** the user stops a save of 10 files after 4 are kept
- **THEN** no further file is downloaded, the 4 stay kept offline, and the finish reads that 4 of 10 files were kept

### Requirement: A save runs in the background

The system SHALL let the user hide the progress view and keep using the app while a save continues. A shell indicator SHALL show that a save is running, its progress or why it is paused, and SHALL reopen the progress view when tapped. Keeping more files while a save runs SHALL add them to the running save, each file once. Files waiting in a save SHALL show as waiting to download on their rows, and keeping them again SHALL NOT be offered.

#### Scenario: Hide and keep using the app

- **WHEN** the user hides the progress view of a running save and opens Playlists
- **THEN** Playlists works as usual, the shell indicator shows the save's progress, and tapping it opens the progress view again

#### Scenario: Keep more while saving

- **WHEN** a save of 10 files is running and the user keeps a folder of 5 more, 2 of which are already in the save
- **THEN** the save's total becomes 13 files

### Requirement: A save waits out a lost connection or an ended session

The system SHALL pause a save, rather than fail its files, when the device loses its connection or the Drive session ends, and SHALL say why. It SHALL continue by itself when the connection returns, and after the user reconnects Google Drive. When the device cannot store more files, the system SHALL stop the save and say the device is out of space.

#### Scenario: Connection lost

- **WHEN** the device goes offline during a save
- **THEN** the save shows `Waiting for a connection`, no file is counted as failed for it, and the save continues when the device is back online

#### Scenario: Session ended

- **WHEN** Drive answers a download with 401 during a save
- **THEN** the save shows `Reconnect Google Drive to continue` with a Reconnect action, and continues after the user reconnects

#### Scenario: Out of space

- **WHEN** the device refuses to store a file during a save
- **THEN** the save stops and says the device is out of space, and the files kept before stay kept

### Requirement: The screen stays on while a save runs

The system SHALL keep the screen awake while a save runs and the app is on screen, where the browser supports it, and SHALL let the user turn this off from the progress view, remembering the choice on the device. On iPhone and iPad the progress view SHALL say that the save pauses when the app leaves the screen and continues when it is opened again.

#### Scenario: Screen kept on

- **WHEN** a save is running and the app is on screen
- **THEN** the app holds a screen wake lock, and lets it go when the save ends or the user turns the option off

### Requirement: A save resumes after the app is reopened

The system SHALL remember a running or paused save on the device and continue it after the app is reloaded or reopened, once the library has loaded, a Drive session exists and the device is online. Files removed from the library meanwhile SHALL be dropped from the save. The user SHALL be able to pause a save and resume it later, and a paused save SHALL stay paused across a relaunch. The offline files view SHALL show an unfinished save with its progress and its pause, resume and stop actions.

#### Scenario: Reload during a save

- **WHEN** the app is reloaded while a save of 10 files has kept 4
- **THEN** after the library loads the save continues with the remaining 6, without downloading the 4 again, and the indicator says it resumed

#### Scenario: Paused stays paused

- **WHEN** the user pauses a save and reopens the app
- **THEN** the save is shown paused and nothing downloads until the user resumes it

### Requirement: A large file continues from where it stopped

The system SHALL keep the received part of a large file (over 8 MB) while it downloads for a save, and SHALL continue an interrupted download of it with a ranged request from the bytes already received, provided the file's Drive version has not changed. When Drive ignores the range, the system SHALL use the full download and discard the stored part. Stored parts SHALL be removed when the file is stored, the save is stopped, the file is removed from offline, or all offline files are cleared.

#### Scenario: Continue a part-way file

- **WHEN** a 40 MB file had 20 MB stored when the app was closed and the save resumes
- **THEN** the download asks Drive for the bytes from 20 MB onward, and the kept file equals the whole file

#### Scenario: The file changed meanwhile

- **WHEN** the stored part was downloaded at an older Drive version than the file has now
- **THEN** the stored part is discarded and the file downloads from the start
