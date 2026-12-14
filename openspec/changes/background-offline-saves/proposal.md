## Why

Keeping many files offline is the way to get a rehearsal library onto a phone, and today it is a leap of faith. Choosing `Keep offline` for 536 tracks (1.5 GB) shows a dialog whose button reads `Working...` until the very end, with nothing about how far it has got, what is downloading, how long is left or whether anything failed (screenshot from 2026-12-13). The dialog cannot be cancelled or put aside while it runs, so the app is unusable for the whole download. Anything that interrupts it (locking the phone, leaving the app, losing the connection, the one-hour Drive session ending, a reload) loses the run: the files already stored stay kept, but the rest fail one by one and have to be found and kept again by hand.

## What Changes

The change lands in three stages, each merged on its own:

1. **Progress.** A bulk keep shows real progress: files done of total, bytes done of total, the files downloading now, an estimate of the time left, and how many failed so far. It can be stopped; files already kept stay kept. The finish says what was kept, what failed and why.
2. **Background.** A save no longer blocks the app. The progress view can be hidden and the save carries on while the user keeps using the app; a small indicator in the shell shows it and reopens the progress view. New keeps join the running save. Rows show `Waiting to download` for queued files. The screen is kept awake while a save runs (the user can turn that off), because a locked iPhone pauses the page. A lost connection or an ended Drive session pauses the save with the reason and a way to continue, rather than failing every remaining file.
3. **Resume.** The save survives leaving and reopening the app or reloading it: what is left is remembered on the device and continues by itself when the app is open, signed in and online. A large file that was part way through continues from where it stopped, using a ranged request, instead of starting over. The user can pause and resume a save, and an unfinished save shows in the offline files view.

Not included:

- Saving while the app is closed or the phone is locked on iPhone. iOS gives web pages no background downloads (no Background Fetch, no Background Sync), and suspends a home-screen web app soon after it leaves the screen. On iPhone a save runs while the app is on screen and resumes when it is opened again. This is stated in the progress view.
- The Background Fetch API on Android and desktop Chromium, which could carry on after the tab is closed but needs a service worker the web app does not have yet. Recorded as a follow-up.
- Native iOS and Android, which keep no offline audio at all yet (`native-playback-follow-ups` 1.10). The save queue's core is platform-free so native can use it when that lands.

## Capabilities

### Modified Capabilities

- `offline-audio-caching`: bulk keeping shows progress, can be stopped, runs in the background with a shell indicator, pauses on a lost connection or ended session, and resumes across app launches, including part-way files.

## Impact

- `mobile-rehearsal-player` (web): a new save queue under `src/app/library/offline/save-queue/` (platform-free core with injected dependencies, a snapshot store for React, a persisted job record), progress plumbing through `offline-keeping` and the shared download in `playback/utils/saved-track-web-download.ts` (per-file progress, cancellation by signal, ranged resume), the bulk offline dialog becoming a progress view, a shell indicator, a `queued` offline state for rows and menus, the offline files view's unfinished save, and Clear all / sign-out clearing the queue and part-way files.
- All bulk keep entry points use the queue: selection and folder `Keep offline`, a composite's stems, a recording's tracks.
- Browser tooling: the mock Drive can hold, fail and record media requests (including `Range`) so scenarios can watch progress, a lost connection, an ended session and a resumed download.
- Docs: the README offline section and the platform notes in design.md.
