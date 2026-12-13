## ADDED Requirements

### Requirement: Keeping many files offline shows its progress

The system SHALL, while it keeps a selection or folder offline, show how many files are kept of the total, the bytes downloaded of the total in human-readable units, the files downloading now, and how many failed so far, and SHALL expose the progress to assistive technology as a progress bar with a value.

#### Scenario: Progress while files download

- **WHEN** the user keeps three files of 2 MB each offline and the first has finished
- **THEN** the view reads `1 of 3 files` and `2.0 MB of 6.0 MB`, and names the files downloading now

#### Scenario: Time left

- **WHEN** a save of known sizes has run for more than five seconds at a steady rate
- **THEN** the view shows an estimate such as `About 4 min left`

#### Scenario: A size is not known yet

- **WHEN** one of the files has no size in the library and its download has not answered yet
- **THEN** the total reads `at least` the known sizes until that file's size is known

#### Scenario: A file fails

- **WHEN** one of the files cannot be downloaded (Drive answers 404)
- **THEN** the others are still kept and the view counts `1 failed`

### Requirement: The end of a save says what was kept and what failed

The system SHALL, when a save ends, say how many files were kept and how many failed, naming up to five failed files with the reason for each and counting the rest.

#### Scenario: The finish names a failed file

- **WHEN** a save ends with one file that Drive answered 404 for
- **THEN** the finish reads `Some files were not kept` and names that file as not found in Google Drive

#### Scenario: Many files failed

- **WHEN** a save ends with seven failed files
- **THEN** the finish names five of them and adds `and 2 files more`

### Requirement: A save can be stopped

The system SHALL let the user stop a save while it runs. Stopping SHALL cancel the files downloading and the files not started, SHALL keep the files already kept, and SHALL NOT cancel a download that playback still needs.

#### Scenario: Stop part way

- **WHEN** the user stops a save of 10 files after 4 are kept
- **THEN** no further file is downloaded, the 4 stay kept offline, and the finish reads that 4 of 10 files were kept

### Requirement: A save runs in the background

The system SHALL let the user hide the progress view and keep using the app while a save continues. A shell indicator SHALL show that a save is running, its progress or why it is paused, and SHALL reopen the progress view when tapped. Keeping more files while a save runs SHALL add them to the running save, each file once. Files waiting in a save SHALL show as waiting to download on their rows, and keeping them again SHALL NOT be offered.

#### Scenario: Hide and keep using the app

- **WHEN** the user hides the progress view of a running save
- **THEN** the app can be used as usual, a strip at the foot of the screen shows `Saving offline · 3 of 4` with a bar, and tapping it opens the progress view again

#### Scenario: Keep more while saving

- **WHEN** a save of 10 files is running and the user keeps a folder of 5 more, 2 of which are already in the save
- **THEN** the save's total becomes 13 files, and the 2 are not downloaded a second time

#### Scenario: A waiting file leaves the save

- **WHEN** a file waiting in a save is removed from offline from its menu
- **THEN** it leaves the save and the save's total goes down by one

### Requirement: A save waits out a lost connection or an ended session

The system SHALL pause a save, rather than fail its files, when the device loses its connection or the Drive session ends, and SHALL say why. It SHALL continue by itself when the connection returns, and after the user reconnects Google Drive. When the device cannot store more files, the system SHALL stop the save and say the device is out of space.

#### Scenario: Connection lost

- **WHEN** the device goes offline during a save
- **THEN** the save shows `Paused: no connection. It goes on when you're back online.`, no file is counted as failed for it, and the save continues when the device is back online

#### Scenario: Session ended

- **WHEN** Drive answers a download with 401 during a save
- **THEN** the save shows `Paused: your Google Drive session ended. Reconnect to go on.`, and continues by itself once the user reconnects Google Drive

#### Scenario: Out of space

- **WHEN** the device refuses to store a file during a save
- **THEN** the save stops and says the device is out of space, and the files kept before stay kept

### Requirement: The screen stays on while a save runs

The system SHALL keep the screen awake while a save runs and the app is on screen, where the browser supports it, and SHALL let the user turn this off from the progress view, remembering the choice on the device. The progress view SHALL say that phones pause the download when the screen locks or the app is left, so the app should stay open until the save is done.

#### Scenario: Screen kept on

- **WHEN** a save is running and the app is on screen
- **THEN** the app holds a screen wake lock, and lets it go when the save ends or the user turns the option off

### Requirement: A save resumes after the app is reopened

The system SHALL remember a running or paused save on the device and continue it after the app is reloaded or reopened, once the library has loaded, a Drive session exists and the device is online. Files removed from the library meanwhile SHALL be dropped from the save. The user SHALL be able to pause a save and resume it later, and a paused save SHALL stay paused across a relaunch. The offline files view SHALL show an unfinished save with its progress and its pause, resume and stop actions.

#### Scenario: Reload during a save

- **WHEN** the app is reloaded while a save of 10 files has kept 4
- **THEN** after the library loads the save continues with the remaining 6, without downloading the 4 again, and the indicator reads `Resumed saving offline · 4 of 10`

#### Scenario: Paused stays paused

- **WHEN** the user pauses a save and reopens the app
- **THEN** the save is shown paused (`Paused · 4 of 10`) and nothing downloads until the user resumes it

#### Scenario: Pausing stops the downloads under way

- **WHEN** the user presses `Pause` while three files are downloading
- **THEN** those downloads stop without counting as failed, the view says `Paused. Kept files stay kept; “Resume” goes on from here.`, and `Resume` starts them again

#### Scenario: Clear all forgets an unfinished save

- **WHEN** the user clears all offline files, or forgets the Drive session, while a save is unfinished
- **THEN** the save stops and does not come back after a reload

#### Scenario: Two tabs

- **WHEN** a second tab of the web app opens while the first is running a save
- **THEN** the second tab leaves the save alone, and takes it over only once the first tab has closed or been silent for 15 s

### Requirement: A large file continues from where it stopped

The system SHALL keep the received part of a large file (over 8 MB) while it downloads for a save, and SHALL continue an interrupted download of it with a ranged request from the bytes already received, provided the file's Drive version has not changed. When Drive ignores the range, the system SHALL use the full download and discard the stored part. Stored parts SHALL be removed when the file is stored, the save ends or is stopped, or all offline files are cleared.

#### Scenario: Continue a part-way file

- **WHEN** a 40 MB file had 20 MB stored when the app was closed and the save resumes
- **THEN** the download asks Drive for the bytes from 20 MB onward, and the kept file equals the whole file

#### Scenario: The file changed meanwhile

- **WHEN** the stored part was downloaded at an older Drive version than the file has now
- **THEN** the stored part is discarded and the file downloads from the start

### Requirement: Part-way files count in the storage figures

The system SHALL show the bytes of files stored part way in the offline files view's storage figures while a save keeps them.

#### Scenario: The stored part shows in the storage figures

- **WHEN** a save is waiting with 4 MB of a file stored part way and the user opens the offline files view
- **THEN** the storage figures read `Part-way downloads: 4.0 MB`, and the line goes once the save ends

### Requirement: A save recovers from storage that stops answering

The system SHALL limit how long it waits on the device storage, so that a storage change the browser abandons or never answers fails rather than blocking later keeps. The system SHALL give up a file in a save that shows no progress for 90 s and try it again as after a lost connection.

#### Scenario: The browser abandons a storage change

- **WHEN** the browser aborts a write to the offline files while a save runs
- **THEN** that file is retried or reported, and the other files in the save carry on

#### Scenario: A file stops moving

- **WHEN** a file in a save shows no progress for 90 s
- **THEN** the file is given up and tried again, and the save does not stay at `0 of N`

### Requirement: The offline files are checked at launch

The system SHALL check the offline files once at launch, before any keep, and SHALL remove what an interrupted save left unusable: a file recorded without its bytes, bytes without a record, sheet music no kept track uses, and part-way files missing a part. A kept track removed this way SHALL be kept again once the library has loaded and Drive is connected.

#### Scenario: A kept track was left half written

- **WHEN** the app opens and a kept track's record has no stored bytes
- **THEN** the record is removed, so the track no longer shows as kept without playing offline, and the track is kept again in the background

### Requirement: A Keep offline notice can be tried again or dismissed

The system SHALL offer `Try again` and `Dismiss` on the Library's `Keep offline` notice. When only a track's sheet music could not be kept, the notice SHALL say the track is kept offline and SHALL be a warning, and sheet music added to a kept track that cannot be kept SHALL be reported once rather than at every launch.

#### Scenario: Sheet music could not be kept

- **WHEN** a track is kept offline but one of its score files cannot be fetched
- **THEN** the Library shows `Sheet music not kept offline` with `Try again` and `Dismiss`, and `Try again` fetches only the missing sheet music
