## Context

From the exploration on 2026-12-13:

- A bulk `Keep offline` (selection bar, a Files folder row, a composite's stems, a recording's tracks) runs `OfflineBatchRunner.keepSources` (`offline/use-offline-request-handler.ts`), which calls `keepManyOffline` (`offline/offline-batch.ts`, three files at a time) and returns one `OfflineBatchResult` at the very end. Nothing is reported in between.
- Each file goes through `keepSourceOffline` (`offline/offline-actions.web.ts`) and `createOfflineKeeping` (`offline/offline-keeping.ts`), which downloads through the shared `startSavedTrackDownload` (`playback/utils/saved-track-web-download.ts`). That download already publishes received and total bytes to a progress store per caller (`saved-track-download-progress.ts`), and shares one fetch between callers of the same file and version; the keep passes a fresh store and throws it away.
- The confirmation dialog (`selection/library-files-confirmation-dialog.tsx`) shows `Working...` on its confirm button and disables Cancel while the keep runs. There is no way to stop a keep.
- The access token is read once when the batch starts. Drive sessions last about an hour and the app never reconnects silently (`auth/google-drive/hooks/use-authorization.ts`), so a long keep that outlives the session fails every remaining file with a 401.
- Offline audio lives in IndexedDB (`playback/audio-cache/audio-store.web.ts`, database `choirlms-audio-cache`). Native keeps no offline audio (`isOfflineStorageSupported = false`, `native-playback-follow-ups` 1.10), so this is a web change.
- The web app has a manifest but no service worker.
- A shared screen wake lock exists (`components/wake-lock/`), used by playback.
- The mock Drive in the browser tooling already answers ranged media requests (`tools/browser-session/mock-media.ts`).

### What each platform allows

| Platform                                       | While the app is on screen                                                                                                                                   | App in the background or screen locked                                                                              | App closed                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| iPhone and iPad, Safari or home-screen web app | Runs. The screen wake lock keeps the screen on (iOS 16.4+; reliable in home-screen apps from iOS 18.4)                                                       | Suspended within seconds; open requests fail or stall. Resumes when the app is back on screen                       | Stops. Resumes at next launch (stage 3)                                                               |
| Android Chrome, installed or in a tab          | Runs                                                                                                                                                         | A hidden tab keeps downloading for a while; Chrome may freeze it after about five minutes, or sooner on low battery | Stops. Resumes at next launch. Background Fetch could continue but needs a service worker (follow-up) |
| Desktop Chrome, Edge, Firefox, Safari          | Runs                                                                                                                                                         | Keeps running in a background tab (timers slowed, downloads continue)                                               | Stops. Resumes at next launch                                                                         |
| Native iOS and Android apps                    | No offline audio yet (`native-playback-follow-ups` 1.10). Native background transfers (iOS background `URLSession`, Android WorkManager) belong to that work |                                                                                                                     |                                                                                                       |

The progress view says that phones pause the download when the screen locks or the person switches apps, so the app should stay open until the save is done. It says this on every device, since a browser cannot tell reliably that it runs on an iPad.

## Goals / Non-Goals

**Goals:**

- Progress a person can trust on a 500-file, 1.5 GB keep: files, bytes, what is downloading, time left, failures.
- A keep can be stopped, hidden, joined by more keeps, paused and resumed.
- Interruptions that are normal on a phone (lock, leave, lose signal, session ends, reload) delay a save instead of failing it.
- A large file that stopped part way does not start over.
- One queue for every bulk keep entry point.

**Non-Goals:**

- Downloads while the app is closed (see the table).
- A service worker. Adding one changes caching and updates for the whole web app and deserves its own change.
- Native offline storage.
- Changing the concurrency of three files, the cache size rules or what `Keep offline` stores.

## Decisions

### 1. One app-wide save queue with a platform-free core

`src/app/library/offline/save-queue/` holds a core that knows nothing about React, Drive or IndexedDB:

```ts
type SaveQueueFile = {
  driveFileId: string;
  name: string;
  sizeBytes?: number; // from the library; may be unknown
};

type SaveQueueFileState =
  | { status: 'queued' }
  | { status: 'downloading'; receivedBytes: number }
  | { status: 'kept'; bytes: number; scoresSkipped: boolean }
  | { status: 'failed'; reason: SaveFailureReason; message?: string };

type SaveQueueSnapshot = {
  status: 'idle' | 'running' | 'paused' | 'finished' | 'stopped';
  pauseReason?: 'offline' | 'session' | 'user';
  stopReason?: 'user' | 'storage-full';
  files: { total: number; kept: number; failed: number; downloading: number };
  bytes: { done: number; total: number; unknownSizeFiles: number };
  current: string[]; // names downloading now
  bytesPerSecond?: number;
  secondsLeft?: number;
  failures: { name: string; reason: SaveFailureReason; message?: string }[];
  startedAt: number;
};
```

The core takes `keepOne(file, { signal, onProgress }) => Promise<KeepOfflineResult>`, a clock, a connection monitor and (stage 3) a job record store. React reads it through `useSyncExternalStore`. Stage 1 creates a queue per bulk action; stage 2 makes one app-wide instance that later keeps join.

The runner (`use-offline-request-handler.ts`) builds `keepOne` from `keepSourceOffline` and reads the latest access token for each file, so a reconnect during a save is picked up.

### 2. Progress numbers

- **Bytes done** = bytes of kept files (their actual size) + bytes received by files downloading now. Files already stored but not kept count at once (they are only pinned).
- **Bytes total** = the library's `sizeBytes` of every file; a file without a size adds its actual size once it is known (the response's `Content-Length`, else when it finishes). While any size is unknown the total reads `at least`.
- **Rate**: bytes received in a sliding window of the last 10 s, sampled every second. **Time left** = remaining bytes over the rate, shown only after 5 s and 1 MB, rounded (`About 4 min left`, `Less than a minute left`) and smoothed so it does not jump by more than a third between updates. Hidden while paused or while more than half of the remaining files have no size.
- Snapshots publish at most four times a second, so a 500-file save does not re-render on every chunk.

### 3. Per-file progress and cancellation through the shared download

`createOfflineKeeping().keepOffline(request, { signal, onProgress })` passes both to its `download` dependency. `startSavedTrackDownload` gains an optional `signal`: when it fires, that caller's waiter is released (the existing `release`), so a download that playback or waveform analysis still waits on keeps going, and one only the keep wanted is aborted. `onProgress` subscribes to the caller's own progress store, which already receives the shared download's fan-out, including a download the keep joined part way.

### 4. Stopping

`Stop` aborts every running file and drops the queued ones. Files already kept stay kept (they are what the user asked for and cost nothing more). The finish says `Stopped. 123 of 535 files kept.` and how to keep the rest (`Keep offline` again skips the kept ones).

### 5. Failures

| Cause                                                     | Handling                                                                                                                                                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No network (`navigator.onLine` false, or a network error) | Stage 1: retried up to 3 times (2 s, 8 s, 30 s) then failed. Stage 2: the save pauses (`Waiting for a connection`) without using a retry, and continues on the `online` event or a check every 30 s |
| 5xx, 429, a stalled download                              | Retried up to 3 times with back-off, then failed                                                                                                                                                    |
| 401 (session ended)                                       | Stage 1: failed with `Reconnect Google Drive and try again`. Stage 2: the save pauses (`Reconnect Google Drive to continue`, with `Reconnect`) and continues when a new token arrives               |
| 403, 404, no Drive version                                | Failed for that file; the save goes on                                                                                                                                                              |
| Device refused to store (`not-stored`, quota)             | The save stops (`This device is out of space`), since every later file would fail too                                                                                                               |
| A score file                                              | As today: the audio is kept, the finish counts the scores that were not                                                                                                                             |

The finish lists up to five failed file names with their reason, and the count of the rest.

### 6. The progress view (stage 1)

The keep confirmation dialog turns into the progress view when confirmed, in the same card:

```
Keeping files offline
[██████████░░░░░░░░░░]  (progressbar, value = bytes, else files)
123 of 535 files · 412 MB of 1.5 GB
About 4 min left · 2.1 MB/s
Now: 06 A bass.mp3, 06 A sopran.mp3 +1
2 failed
                                   [Stop]
```

The bar has `accessibilityRole="progressbar"` and a value label (`23 percent, 123 of 535 files`). Text updates are not announced on every tick; the finish is announced. Stage 2 adds `Hide` beside `Stop`.

### 7. Background (stage 2)

- The app-wide save lives in `offline/save-queue/offline-save-session.ts`: one save at a time, which later keeps join (`queue.add`, each file once). The Library controller (`use-offline-request-handler.ts`) configures it, since it holds the Drive session. A save does not belong to the screen that started it; a bulk keep ends the selection at once.
- `OfflineSaveHost` sits in the shell's main column, just above the selection bar and the mini-player (so in the wide layout it is at the foot of the column beside the rail). It shows the progress dialog while open; `Hide`, Escape or the back gesture hides it, and a strip shows `Saving offline · 123 of 535` with a thin bar, or the pause reason; a tap reopens the view. When a save someone asked to watch (a bulk keep) ends, the strip says how it ended, with `Close`; it stays until closed, since a list of failures needs time to read. A single file's keep reports on its row and through the library's issue instead.
- **Pausing** (`save-queue-pause.ts`): a network error while `navigator.onLine` is false pauses the whole save until the `online` event, or a check every 30 s; a 401 pauses it until the access token changes (after Reconnect). The file that hit it goes back to the front without using up a retry, and every other worker waits at the same gate. The rate and time left are measured again from the moment it goes on. A network error while the browser says it is online is retried and then failed as in stage 1, since `onLine` can be wrong in that direction.
- Keeping more files while a save runs asks as now (with what it will download), then adds them to the running save (each file once); totals grow.
- The offline state store gains `queued` (rows read `Waiting to download`; the menu shows a disabled `Waiting to download` and `Remove from offline`, which takes the file out of the save, or stops it if it is downloading).
- A single-file `Keep offline` from a menu also goes through the queue, so everything that downloads for offline shows in one place.
- The screen is kept awake while a save runs and the app is on screen, through the shared wake lock. `Keep screen on while saving` in the view turns it off, remembered on the device.

### 8. Resume (stage 3)

- **Job record**: `localStorage` key `choirlms.offline-save-queue.v1` holds the files still to do (Drive file id, name, size, Drive version), the counts so far, the failures, and whether the user paused. It is written when files finish (at most every 2 s) and removed when the save finishes or is stopped.
- **On launch**: once the library has loaded, an unfinished job is restored. Each file is looked up in the library by Drive file id; files no longer in the library are dropped. It continues by itself when there is a session and a connection (unless the user paused it); otherwise it shows paused with the reason. The indicator says `Resumed saving offline`.
- **Part-way files**: a separate IndexedDB database `choirlms-offline-partials` (so the audio cache database needs no upgrade) stores chunks of a file being downloaded for a keep, append-only, keyed by Drive file id and chunk number, with a record of the Drive version and bytes received. Files over 8 MB checkpoint every 4 MB. On resume the download asks for `Range: bytes=<received>-`: a `206` continues from the stored chunks; a `200` (range ignored) or `416` drops them and uses the full response; a different Drive version drops them before asking. The chunks are removed when the file is stored or the save is stopped.
- **Pause and Resume** buttons in the view; a user pause survives a relaunch. Pause stops the downloads under way without counting them as failed, and they start again from the front on Resume (from 3b, from their last checkpoint).
- **As built (3a)**: the record is kept by `save-job-keeper.ts` for the app's one save (`offline-save-session.ts`), so any keep, bulk or single, can be picked up. A page closing (`pagehide`, which a reload fires) writes the latest state and marks the record free (`heartbeatAt: 0`), so a reload picks the save up at once; a tab that finds the record busy looks again every 5 s. The restore waits for a non-empty library, since an empty one may only be a library still arriving. Where there is no `localStorage` (the native app) a save is simply not resumable.
- **As built (3b)**: `offline/partials/` holds the store (`partial-store.web.ts` on IndexedDB, a no-op on native, a memory one for tests) and `resumable-download.ts`, which ties one file and Drive version to it. `downloadSavedTrackBlob` takes the resumable download for a keep: it checkpoints every 4 MB once the file's total is known to be 8 MB or more, sends `Range: bytes=<stored>-` when parts are stored, joins the parts to a `206` answer, and falls back to a whole download on a `200`, a `416` or a total that does not add up. A paused, held or offline-waiting save keeps its parts; the session clears the whole store when a save ends, is stopped or is forgotten (`Clear all`, forgetting the Drive session), so a file taken out of a running save keeps its part only until that save ends. Only one tab runs a save at a time, so clearing the whole store is safe.
- **Offline files view**: an `Unfinished save` group at the top with the progress, Resume or Pause, and Stop; part-way bytes count in the storage figures. `Clear all` and clearing on sign-out remove the queue entry and part-way chunks; `Remove from offline` on a queued file takes it out of the save, and its chunks go when the save ends.

### 9. Recovery after an interrupted save

Found on 2026-12-13: a long save cut off on an iPhone left the next launch's save stuck at `0 of 19 · 0 B` with three files "now" downloading, and a "Could not keep offline" card that came back at every launch.

- **Cause.** The audio cache runs its writes and pins one at a time. The IndexedDB stores settled a transaction only on `complete` or `error`, but a transaction the browser aborts (a full device, or Safari suspending the page mid-write) fires only `abort`. That store call never settled, the cache's queue waited on it forever, and every later keep (which pins first) hung. Opening the database had no time limit either, and a connection Safari closed was never opened again.
- **Storage kit** (`storage/indexed-db-kit.ts`): one place for the IndexedDB slice the offline stores use. A transaction settles on `abort` too; opening is limited to 5 s and tried three times; each operation is limited to 30 s (10 s for a read or a listing); a time-out or a closed connection opens a fresh one next time, and a closed connection is retried once. Both the audio cache and the part-way store use it.
- **Stalled file.** The queue watches each file: no progress for 90 s gives the file up as a passing connection failure, so it is retried (and continued from its stored part) instead of holding its place forever (`save-stall-watch.ts`).
- **Launch check.** Once per launch, before any keep, the audio cache removes an entry without its bytes, bytes without an entry, an entry with no size, and score files no kept track uses (a shared score keeps only the tracks still kept). A kept track removed this way is kept again once the library and Drive are ready, through the app's save. The part-way store removes a file missing a part and parts no file owns.
- **The notice.** A track kept without some of its sheet music now reads `Sheet music not kept offline`: "<track>" is kept offline, but some of its sheet music could not be kept, as a warning rather than an error. Every `Keep offline` notice on the Library card offers `Try again` (keeps the track again, fetching only what is missing) and `Dismiss`. Sheet music added to a kept track that cannot be kept is reported once per track and set of score files on the device, not at every launch.

## Risks / Trade-offs

- **Memory**: a file is held in memory until stored, as today. Three at a time keeps the peak at three files.
- **A held wake lock drains the battery.** It only applies while a save runs and the app is on screen, and can be turned off.
- **Drive's CORS exposure of `Content-Range`** is not guaranteed; the resume trusts the `206` status and checks that the stored plus received bytes match the expected size when one is known, else falls back to a full download.
- **Two tabs** of the web app could each resume the same job. The job record carries an owner id and a heartbeat (every 5 s); a tab only resumes a job whose heartbeat is older than 15 s.
- **iOS suspends requests mid-file.** The resulting errors arrive when the app returns; they count as connection errors, so the file is retried (and, from stage 3, continued from its last checkpoint) rather than failed.

## Open Questions

- None blocking. The indicator's exact place in the wide layout is settled while building 2.2 with screenshots.
