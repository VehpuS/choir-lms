## 1. Progress (stage 1, its own pull request)

- [x] 1.1 Mock Drive media control for scenarios: hold a file's media until released, fail it (network error or a status), and record each media request with its `Range` header
- [x] 1.2 Save queue core (`offline/save-queue/`): files and their states, three at a time, totals (files, bytes, unknown sizes), rate over a 10 s window and smoothed time left, throttled snapshots, stop, failure classes and retries (design 2, 4, 5), with specs
- [x] 1.3 Per-file progress and cancellation: `keepOffline` takes `{ signal, onProgress }`; `startSavedTrackDownload` takes a `signal` that releases only that caller's waiter, with specs (a stopped keep does not cancel playback's download)
- [x] 1.4 The runner runs bulk keeps through the queue and reads the latest token per file; selection and folder keeps show progress; composite stem and recording keeps run through the queue and report only the finish, as before (their progress view is follow-up F.2)
- [x] 1.5 Progress view: the keep dialog becomes the progress view (bar with progressbar role, files and bytes, time left and rate, now downloading, failed count, Stop) and the finish names failures (design 6), with component specs
- [x] 1.6 Browser scenario `offline-save-progress`: a bulk keep of held files shows `1 of 3 files` with sizes, a 404 is counted and named, Stop keeps what is kept and downloads nothing more
- [x] 1.7 README offline section and this change's notes updated

## 2. Background (stage 2, its own pull request)

- [x] 2.1 One app-wide queue that later keeps join (each file once); `queued` offline state on rows (`Waiting to download`) and menus; `Remove from offline` on a queued file takes it out of the save
- [x] 2.2 `Hide` in the progress view and the shell indicator (above the selection bar and mini-player, at the foot of the main column) that reopens it; single-file `Keep offline` through the queue
- [x] 2.3 Pause and continue: offline (network errors and `navigator.onLine`, `online` event, a check every 30 s), session ended (401, Reconnect, continue on a new token), out of space stops the save
- [x] 2.4 Screen wake lock while a save runs and the app is visible; `Keep screen on while saving` remembered on the device; the iPhone and iPad note
- [x] 2.5 Browser scenarios: hide and the indicator reopens the view; keeping a file already in the save joins it; the browser goes offline then online; the wake lock is held and released (`offline-save-background`, `offline-save-pause`). A 401 that pauses until Reconnect is covered by unit tests; its browser scenario is F.3
- [x] 2.6 README and the platform table in design.md checked against what was built

## 3. Resume (stage 3, two pull requests: 3a picks the save up, 3b continues part-way files)

- [x] 3.1 Job record in `localStorage` (design 8): written as files finish, restored once the library has loaded, files no longer in the library dropped, continues when signed in and online; Pause and Resume, with a user pause kept across launches; owner heartbeat so two tabs do not both resume (3a)
- [x] 3.2 Part-way files: `choirlms-offline-partials` IndexedDB store, checkpoints every 4 MB for files over 8 MB, ranged resume with the 206 / 200 / 416 and version rules, removal on store, save end, stop and clear, part-way bytes in the offline files view's storage figures, with specs (3b)
- [x] 3.3 Offline files view: `Unfinished save` group with progress, Pause or Resume, Stop; `Clear all` and forgetting the Drive session (which clears offline files) stop and forget the save (3a)
- [x] 3.4 Browser scenarios: reload part way and the save continues without downloading kept files again; a paused save stays paused after a reload; `Clear all` clears an unfinished save (3a, `offline-save-resume`)
- [x] 3.5 Browser scenario: a seeded part-way file continues with `Range` and the kept bytes equal the file (3b, `offline-save-partial`)
- [x] 3.6 README updated and spec deltas checked against the built behavior (3a and 3b)

## 4. Checks on devices (Moshe)

- [ ] 4.1 iPhone home-screen app: keep a few hundred files; the progress reads right, the screen stays on, locking the phone pauses and opening the app continues, a reload resumes
- [ ] 4.2 Android Chrome or desktop: the same, plus hiding the tab for a few minutes

## 5. Recovery after an interrupted save (its own pull request)

- [x] 5.1 Storage kit for the offline IndexedDB stores: a transaction settles on abort, time limits on opening and on each operation, a fresh connection after a time-out or a close; the audio cache and part-way store use it, with specs (design 9)
- [x] 5.2 A file with no progress for 90 s is retried as a passing connection failure, with specs
- [x] 5.3 Launch check of the audio cache and the part-way store (broken entries, stray bytes and parts, unused score files); kept tracks it removed are kept again, with specs
- [x] 5.4 `Keep offline` notice: sheet-music wording as a warning, `Try again` and `Dismiss` on the Library card, sheet music added to a kept track reported once, with specs

## Follow-ups

- F.1 Background Fetch on Android and desktop Chromium, so a save can carry on after the tab is closed. Needs a service worker, which the web app does not have; a change of its own (found 2026-12-13 while planning).
- F.2 Progress view for keeping a composite's stems and a recording's files offline; today they run through the queue and report only the finish (found 2026-12-13 while building stage 1).
- F.3 A `Reconnect` button in the paused progress view, and a browser scenario for a session that ends mid-save; the mock Drive has no reconnect flow to drive yet (found 2026-12-13 while building stage 2).
- F.4 Drop a file's part-way bytes as soon as it is taken out of a running save (`Remove from offline` on a waiting file), rather than when the save ends (found 2026-12-13 while building stage 3b).
