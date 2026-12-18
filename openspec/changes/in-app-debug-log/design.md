## Decisions

### Decision 1: A small core, written to from anywhere, free when off

`createDebugLog` holds a ring buffer (3000 events) and an `isRecording` flag. `record(area, event, data?)` returns at once when recording is off, so call sites cost one function call in normal use and never need their own guard. Data is plain JSON, copied when recorded (so a later change to an object does not rewrite history), and values longer than 200 characters are cut.

### Decision 2: Time is relative, with the wall clock beside it

Each event has `t` (milliseconds since the session began, from `performance.now()`, to a tenth) and `at` (epoch milliseconds). `t` is what to read a timeline by; `at` lines a log up with a screen recording or with another log. A restored log keeps its old events under an earlier session id and starts a new one when the app starts again.

### Decision 3: Recording is a stored preference, and the log is stored too

The switch is remembered across launches. While recording, the buffer is written to storage (debounced, capped around 600 KB) and restored at the next launch, because the failures worth logging include the system closing the app in the background. The stored log is cleared by `Clear log`, and goes when recording is turned off and the log cleared; turning recording off alone keeps it so it can still be downloaded.

### Decision 4: Marks are events, and a bar keeps them one tap away

`Sound is thin`, `Sound is clear` and `Mark` write `mark` events. Settings is an overlay and could be used, but a person listening for a fault should not have to leave the screen, so a small bar with the three buttons shows on every screen while recording is on.

### Decision 5: Watchers install only while recording

`error`, `unhandledrejection`, `visibilitychange`, `pagehide`, `pageshow`, `freeze`, `resume`, the browser's `devicechange`, the media element's events and a one-second state sample are installed when recording starts and removed when it stops. The sample writes only when something changed (or every ten seconds as a heartbeat), so an idle hour is a few hundred events, not thousands.

### Decision 6: The header asks the areas, not the other way round

Areas register a header provider (`registerDebugLogHeader('audio', () => ({...}))`). The dump calls each, so the audio facts (session type, contexts, devices) are read when the log is saved and a failing provider is recorded as an error, not a failed download.

### Decision 7: Privacy

The log holds no audio, no track, file, playlist or folder names, no Drive ids and no typed text. Ids are the app's own opaque library ids. Input and output device names are included on purpose (a Bluetooth earbud's name is the fact being looked for) and the Settings page says so next to the buttons. Nothing is sent anywhere: the person downloads, shares or copies the log and chooses where it goes. Email addresses are scrubbed from every string, like addresses and long identifiers, since a sign-in error can quote the account.

## Risks

- **Volume:** a long recording fills the buffer and drops the oldest events. Fine for a session; the header says how many were dropped.
- **Storage writes while recording:** debounced to once a second, and a failed write (a full device) is ignored and noted once.
- **Leaving it on:** the Settings page shows that recording is on, and so does the mark bar.

### Decision 8: The log must not be able to slow the app (added 2026-12-14)

The first log from a phone showed the log itself freezing the app: the sampler's timer chain doubled every second (see `clear-playback-while-listening` design Findings 7). Two guards, so a mistake in a writer can never cost the app:

- **One interval per recording.** The watchers use an interval scope (`repeat` and `stopRepeating`), started once; nothing schedules the next tick from inside a tick.
- **A rate limit in the core.** More than 300 events in one second are counted and dropped, and one `rate-limited` event per second says how many. A runaway writer then costs a counter, not the main thread.

### Decision 9: Drive and library events (added 2026-12-18, F1)

Four areas write outside audio, each through a small helper beside its feature so the call sites stay one line and the helper is specced alone:

- **`drive-auth`** (`auth/google-drive/utils/drive-auth-debug-log.ts`): a `state` event whenever the session changes (status, whether there is a session, write access, its expiry or its error), not on every render, with the minutes left; and the steps `sign-in-started`, `sign-in-finished`, `sign-in-dismissed`, `sign-in-failed`, `signed-out` and `session-expired` (a Drive call refused the session). The latest state is the header's `drive`, so a log started after signing in still says how the session stood. Never the token, the scope's text or the account.
- **`drive`** (`library/drive/utils/drive-list-debug-log.ts`): each folder or search load, `list-started` with browse or search, the root and the depth, then `list-finished`, `list-failed` (with whether Drive refused the session) or `list-cancelled` (replaced by a newer load), with its milliseconds. Never a folder's name or id, or the search text, which the person typed.
- **`drive-import`** (`library/saved-rehearsal-library/drive-import-debug-log.ts`): adding Drive files to the library, the plan's counts at the start, then the outcome counts and up to ten failures, each by a hash of its item id with the item's name cut out of its message.
- **`offline-save`** (`library/offline/save-queue/save-queue-debug-log.ts`): the one save session followed from outside, `save-started` (and whether it was resumed after a relaunch), `files-added` when a keep joins a running save, `file-failed` with the reason by a hash of the Drive id, and a `status` event on every status or pause-reason change with the files and bytes so far. Byte progress alone is not written: it arrives several times a second, and the next status says how much moved.

### Decision 10: Taking the log off a phone running the native app (added 2026-12-18, F2)

A native app has no downloads folder to save into, so `Download log` becomes `Share log`, React Native's `Share` with the log as text and the file name as the title, which opens the system share sheet (Mail, Messages, Files, Drive). `Copy log` uses `expo-clipboard`, already a dependency, loaded on demand. No new dependency: writing a file to share would need `expo-file-system` and `expo-sharing`.

Android hands shared or copied text to the other app in one message with a size limit (about 1 MB, and the text counts twice as UTF-16), and a full log can be larger. So on native both carry at most 250,000 characters: `fitDebugLogDump` keeps the newest events that fit, and the file's `trimmed` and the status line (`Log shared, without the oldest 120 events so it fits`) say how many were left out. The web keeps the whole log.
