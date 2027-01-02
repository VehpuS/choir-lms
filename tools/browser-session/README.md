# Browser session tooling

Drives the Expo web export in a live Chromium (Playwright) with a **mock
library**, so no Google sign-in or Drive access is needed. Works in any remote
session that has the pre-installed browser.

- `mock-library-session.ts` — `openMockLibrarySession({ library })` serves
  `packages/mobile-rehearsal-player/dist-browser-test` (single-page fallback included), seeds
  the library into `localStorage` before the app starts, and returns a
  Playwright `page`.
- Fixtures live in
  `packages/mobile-rehearsal-player/src/test-support/mock-library/` —
  `buildMockSource`, `buildMockPlaylist`, `buildDefaultMockLibrary`. A spec
  keeps the storage keys in step with `@org/audio-library-runtime`.
- `mock-library-entities.ts` (same folder as the fixtures) — builders for what a
  scenario seeds beyond tracks: `buildMockLoop`, `withMockPlaylistItems`,
  `withMockTags`, `buildMockMarker`, `buildMockLyrics`, `buildMockComposite`,
  `buildMockRecording`. Put loops and composites on `MockLibrary`; pass
  `recordings` to the session (seeded into IndexedDB, records only, no audio).
  A spec reads them back through the real runtime, so they stay in step with it.
- `mock-drive-session.ts` — a small mock Google Drive. `drive: { state }` on
  `openMockLibrarySession` / `runScenario` is `'signed-out'` (default), `'expired'`
  or `'authorized'` (with optional `files` and `inaccessibleFileIds`). It seeds the
  app's stored session, answers `googleapis.com/drive/v3/**` locally, and serves a
  stub `accounts.google.com` page so Reconnect can be observed
  (`session.drive.signInRequests`, `.apiRequests`). Extend `MockDriveAccount` and
  the route when a test needs more.
- `scenario-runner.ts` — `runScenario({ library, steps })` opens the session,
  gives the steps `page`, `shot`, `pass` and `session.readStored(key)` (what the
  app persisted), and exits non-zero on failure.
- `page-helpers.ts` — `openTab`, `waitForTrack`, `openTrackMenu`, `chooseMenuItem`,
  `expectToast`; and `session.expectNoConsoleErrors(ignore?)` (opt in per step;
  a short baseline of known errors is ignored). A failing scenario also writes
  `failure-trace.zip` (`npx playwright show-trace <file>`) and
  `failure-console.txt` next to `failure.png`; CI uploads them with the screenshots.
- The page's Content-Security-Policy (the meta tag in `public/index.html`) is
  enforced in every scenario: `runScenario` fails the run on any violation
  (`session.assertNoCspViolations`), so a new feature that needs an inline script,
  an eval or a script from another origin shows up as a failing scenario.
  `session.expectCspViolation(part)` claims one a scenario causes on purpose
  (`content-security-policy.scenario.ts`). Playwright's own `evaluate` is exempt
  from the eval check, so try eval through a string timer.
- Browser APIs a scenario needs to observe (Screen Wake Lock, the Media Session,
  `navigator.storage.persist`) are stubbed or wrapped with `page.addInitScript`
  as plain script text, then `page.reload()`; see `screen-wake-lock`,
  `media-session` and `persistent-storage`. Code passed to `page.evaluate` must not
  contain named inner functions (the test runner's transform adds a `__name`
  helper the page does not have); use inline code or a string.
- `agent-page.scenario.ts` — the page as a reader without JavaScript gets it (phone upright, phone on its side, desktop): what the app does, who can connect Drive, every line reachable by scrolling down and no sideways scroll; then the running app has replaced it. `openMockLibrarySession` waits for that before the steps start.
- `agent-tools.scenario.ts` — the tools an AI agent in the browser can use, called through `agent-tools-stub.ts` (a stand-in for a browser with WebMCP): nothing new in a browser without them; the first call waits for the user's answer, later ones do not ask; `get_playback` reports what plays; what is switched off in Settings is refused with a reason, also after a reload.
- `agent-tools-add.scenario.ts` — an agent makes a loop, marks a place, puts the loop in a playlist and plays it: each permission is asked for once, each step shows in the Library, and with adding switched off looking still works.
- `shell-navigation.scenario.ts` — tabs, Library chip and Files folder kept, reload, phone and desktop layout.
- `library-files-organize.scenario.ts` / `library-files-bulk.scenario.ts` — Files search, create folder, move, delete with confirmation; selection bar, bulk Add to playlist, and the remembered "Include playlists?" choice.
- `library-files-sticky-selection.scenario.ts` — the Files view's header row (select control) and selection bar pin under the Library header in a long folder: selecting mid scroll, `Select all` and `Cancel` from the pinned bar, one of each control on screen, the header back in its place at the top; phone and desktop widths.
- `sticky-selection-headers.scenario.ts` — the same pinning in the other long lists: Tracks, Loops, Playlists, Recordings, an open playlist, an open tag, and Drive in Add, where the pinned row also goes back a folder and pins again after a folder opened mid scroll swaps the list; changing tabs mid scroll; a desktop width for Drive.
- `play-or-queue.scenario.ts` — `Play next` and `Add to queue` follow the playback state: with nothing playing a track menu and a Recents row menu leave them out and the bulk bar offers `Play`, which starts the selection as a queue; once something plays `Play` stays on the bar and the two queue actions are first in its overflow.
- `folder-browser.scenario.ts` — the shared folder picker from a Files row's `Move to folder`: New folder, breadcrumb jump, search in the folder shown then the whole library, moving from a result, the recent destination chip, a refused folder with its reason, and a footer that keeps its place between a full and an empty folder.
- `drive-save-folder.scenario.ts` — the same picker over the mock Drive, from a composite's Export…: New folder in Drive, the Shared with you root refusing `Save here` with no New folder, folder search opening a result under its parents, the chosen folder returned to the export sheet, and the picker reopening there.
- `sheet-music-drive-pick.scenario.ts` — adding sheet music from Drive through the shared item picker: a folder lists only score files with the note saying so, a search typed while the picker still fades in over the Sheet music sheet keeps the picker and focus, an opened sheet starts focus inside it (not on its backdrop), a name search finds a score, picking adds it to the track with no `Saved to library` card or `Move…` (sheet music is not a Files item), and picking it again is refused with why.
- `playlists.scenario.ts` — create, rename, reorder, remove with Undo, delete with confirmation, and finding a played playlist in Recents.
- `recents-resume.scenario.ts` — shuffle and repeat a playing playlist, reload, resume it from Recents: the entry stores both, resuming restores them, and its row stays listed while it plays; once another track plays, the playlist played again from the Library is left out like any current item.
- `media-probe.ts` — `mediaProbe: true` on the session records the media elements the app plays; `readMediaState(page)` returns the latest one's `currentTime`, `paused`, `playbackRate` and `duration` (the player's element is outside the DOM).
- `loops.scenario.ts` — make a loop, trim it with the steppers, see it under its track and in Loops, edit it, and play it from its start (with a whole-track control).
- `playback.scenario.ts` / `playback-long-track.scenario.ts` — play, pause, seek, the queue (next, previous, reorder, shuffle), speed and pitch (readout, player rate and audio clock agree), and a ten-minute track.
- `landscape-device-matrix.matrix.scenario.ts` — the wide-short layout on `LANDSCAPE_PROFILES` (iPhone 14 and Pixel 7 on their side, real viewports and touch): the rail, the Now Playing pane, the pitch panel and the piano with full screen, all by tap. Slow: matrix lane.
- `playback-slowdown-quality.matrix.scenario.ts` — measures the audio the player produces at 1x, 0.75x, 0.5x, 0.25x and +2 semitones on three device profiles (`captureMediaOutput` for speed, the audio tap for the pitch shifter), against baseline-plus-margin thresholds. Slow: matrix lane.
- `offline-save-progress.scenario.ts` — keeping a whole library offline: the progress view (files and bytes, the bar's value, the file downloading now, failures so far), Stop with what was kept and why a file failed, and keeping again downloading only the files not yet kept. The mock Drive holds and fails downloads on cue through `mock-media-gate.ts` (`mediaGate` on an authorized account, which also records each media request and its range).
- `offline-save-background.scenario.ts` — a save running app-wide: `Hide` leaves it behind a strip with its progress that reopens the view, keeping a file already in the save does not download it again, the screen is held awake while it runs (a recording Screen Wake Lock) and let go when it ends, and the strip reports the end until closed.
- `offline-save-pause.scenario.ts` — a save started with the browser offline (`context.setOffline`) pauses and says why without failing any file, and goes on by itself once back online.
- `offline-save-resume.scenario.ts` — a save left part way by a reload picks up by itself without downloading kept files again; a paused save stays paused after a reload; the offline files view shows the unfinished save with Resume; `Clear all` stops it and it does not come back.
- `offline-save-partial.scenario.ts` — a big file a save stopped part way asks Drive only for the rest (a `Range` request from the stored part), shows the stored part as "Part-way downloads" in the offline files view while it waits, and is kept whole.
- The mock Drive is writable and keeps its files in memory (`mock-drive-store.ts`): `files.create`, multipart and resumable upload, patch (rename, trash, parents, app properties), delete, `about`, and download of what was uploaded. `session.drive.store` is the live store, so a scenario can read what the app wrote. `files.list` queries are evaluated by `test-support/mock-drive/drive-query.ts` (name, name contains, mimeType, `'<id>' in parents`, `'me' in owners`, `sharedWithMe`, `trashed`, `appProperties has {…}`, and/or/parentheses; a query it does not understand throws). `writeAccess: true` on an authorized account stores the Drive write scope, so backup does not ask for it. `mock-drive-writes.scenario.ts` proves all of this.
- (Older note) The mock Drive answers file listings the way Drive does for two parts of the query: `'<id>' in parents` (a file with no `parents` is in the root) and `name contains '<text>'` (case-insensitive, any folder); `session.drive.listQueries` records every `q`. Give `files` objects with `id`, `name`, `mimeType`, `size`, `parents`.
- `tags.scenario.ts` / `library-filters.scenario.ts` / `drive-add-browse-search.scenario.ts` — edit, view and remove tags and see them in Tags and Recents; search scope and the Any/All tag filter; browse, open a folder and search in the Add tab. `visibleText(page, text)` picks the visible element, since screens stay mounted behind the one in front.
- The mock Drive also answers a single-file request (`files/<id>`) with the matching object from `files`, which the import needs to read a file's name and type.
- `drive-add-quick-move.scenario.ts` — after saving a track in Add, `Move…` on the saved card moves it into a library folder (`Moved to <folder>`), `Open` shows that folder in Files, and the next save moves in two taps because the picker opens at the last folder; `Save to…` from a row menu saves a track straight into a folder, filed there only.
- `drive-import.scenario.ts` / `drive-offline-and-session.scenario.ts` — save from the Add tab, select and review an import (counts, Flatten, already in the library; the summary bar opens the counts in place, a wide window and a phone on its side show them beside the folders, and `New folder` makes a folder in the one shown), import, then `Move N items…` moves what the import created into another folder, `Undo` puts it back and `Open <folder>` shows where it went; `drive-import-retry-move.scenario.ts` fails one track's load, retries it, and moves both runs' tracks together; Keep offline (downloaded once, played from the kept copy, with a not-kept control), Offline files and Clear all, and Forget session. Reconnect after an expired session is in `drive-access-banner.scenario.ts`.
- `drive-import-staged-folder.scenario.ts` — `Add tracks from Drive` from a Files folder (Concerts / Spring) keeps that folder through a bulk import: the review opens there with its parents on the path and plans against it, even though another folder was the last import destination, and Import here files the new track there.
- `show-in-add-folder.scenario.ts` — `Show in Add` on a track in a Files folder (Concerts / Spring) keeps that folder: a track saved from the row in Add is filed there, and a bulk import's review opens there and files the import there. From the Tracks view it clears a folder an earlier `Add tracks from Drive` left behind, so the save goes to the library root.
- `show-in-add-search-folder.scenario.ts` — `Show in Add` on a track found by a Files search over All files, run from the top of Files, files a track saved in Add into the folder of the track that was found (Concerts / Spring), not the folder the search started in.
- `drive-expired-session-offline-playback.scenario.ts` — a track kept offline still plays after the Drive session has expired (the session is expired by storing an expired sign-in and reloading): no sign-in, no Drive call, and an unkept track still offers Reconnect.
- `account-menu.scenario.ts` — the account menu on a short phone: its six rows are in view, `Back up and import` swaps the card to its three actions, the back button, Escape and the browser's Back each return to the menu before closing it, and the menu reopens at its top level. `openBackUpAndImport(page)` in `page-helpers.ts` opens that level for other scenarios.
- `backup.scenario.ts` — back up from `Back up and import` in the account menu: the bundle lands in `Choir LMS / Backups`, is marked, is read back with the app's own `parseLibraryBundle` (tracks, lyrics, markers, tags, loop, playlist, no access token), and only the newest five backups are kept; without the write permission the app asks first (Not now writes nothing, Allow starts the sign-in).
- `mock-bundles.ts` — `buildMockBundleFile({ library, fileName, folderId, author, sharedWithMe })` builds a bundle with the runtime's own `buildLibraryBundle` (so it follows the code's format) and returns the Drive file object and its bytes, to put in the account's `files` and `media`. `restore-import.scenario.ts` uses it: Restore lists the backup; Add to my library previews, then adds the new items in the import's own folder, inside a folder made with `New folder` in the picker, and reuses what you have; Replace saves a backup first, can be cancelled, and is undone by restoring that backup.
- `library-file-import.scenario.ts` — a library file an agent wrote from the example on `library-file.md`, with none of the app's own properties, is listed by its name, previewed (what is new, and one marker that can't be read) and imported into a new folder.
- `import-from-device.scenario.ts` — `From this device` on `Import shared library` while signed out: another JSON file is refused, a Drive track is previewed as not checked, and a file of YouTube tracks and a playlist is added and plays without asking Drive for anything. `youtube-player-stub.ts` is the stand-in for YouTube's player that it shares with `youtube-tracks.scenario.ts`.
- `youtube-small-player.scenario.ts` — the small YouTube player with the same stand-in: Up next, minimizing, the Practice tools menu, a row's menu, dragging, the queue's next video, a phone on its side, a wide window, Close and play again, and Open. At each stop the video is whole, nothing is over it, and it was neither paused nor rebuilt on the way.
- `share-and-access.scenario.ts` — Share a folder (a marked bundle of just that folder goes to `Choir LMS / Shares`, no audio); Import shared library with the "need access" warning, the access guide grouped by owner, Copy list (the clipboard is granted in every session), and Check again after `session.drive.inaccessible.clear()` simulates the owner sharing the files.
- `mock-recordings.ts` — `recordings: [...]` seeds recording records (with `recordingsWithTone: true`, each gets a steady tone as its audio, so it can be prepared as a composite stem); `readRecordedAudio(page)` reads every stored recording and its real audio back from the app's IndexedDB (16-bit chunks) so a scenario can run it through the pitch pipeline. `composite-recording-stems.scenario.ts` adds a take to a composite from the Mix panel and from the take's row, checks it is prepared from its own audio, and that deleting it shows `Recording deleted`; `recordings.scenario.ts` records a take with the stem as the microphone (consent, timer, save sheet, name, the take holds E4, C♯4, C4, listed, played, renamed, deleted); `pitch-detection.scenario.ts` turns on Pitch detection and reads E4, C♯4, C4 from the app's pitch monitor (a label like `C4, 17 cents flat`).
- `mock-lyrics.ts` — `lyricsLookup: [...]` on the session answers the app's Look up (LRCLIB, `lrclib.net/api/search`) with the given candidates; `session.lyricsSearches` records what was searched.
- `markers.scenario.ts` / `lyrics.scenario.ts` — add, rename, jump to, loop between and delete markers; view, edit, delete, type and look up lyrics (consent first, kept only on Save).
- `original-recording.scenario.ts` — a track's `Original recording` links: list, add a pasted Spotify link (saved without share tracking), `Listen` pauses the practice track and loads the official player (stub pages served under the page's `frame-src`), `Open in Spotify`.
- `device-tracks.scenario.ts` — `Add from this device` in a Files folder: a file that is not audio is refused, an audio file uploads in chunks to the Drive folder picked, becomes a track filed in that Files folder, and the Drive folder is remembered.
- `composites.scenario.ts` — Composites list, playing one, the Mix panel (mute, solo, built-in preset, Save as preset stored with the composite), the export sheet, and Re-link for a stem whose track is gone.
- `settings.scenario.ts` — the Settings categories, Bulk selections and Renaming preferences (change, saved, kept after a reload, reset to Ask each time).
- `add-to-playlist-snackbar.scenario.ts` — issue #36.
- `sheet-music-pdf.scenario.ts` — opens a real four-page PDF as a track's sheet music; the score is a web link whose bytes `webFiles` serves (CORS open), so no Drive is needed.
- `sheet-music-pdf-jpeg2000.scenario.ts` — a PDF holding only a JPEG 2000 image (as scanned scores often do) draws on the page canvas, and pdf.js's OpenJPEG decoder is fetched from the app's own origin.
- `sheet-music-marks.scenario.ts` / `sheet-music-marks-pdf.scenario.ts` — marks on sheet music: pen, highlighter in a picked color, text, comment, eraser, moving to another staff, undo and redo on a MusicXML score, the same marks on the library's copy after a reload, and hiding them; on a PDF, with real touch events, one finger draws and two scroll, a mark keeps its place in another layout, a phone on its side shows every tool, and a finger still draws after it turns. A short score, drawn in one piece, keeps its marks through a zoom and a hidden part. `marks-helpers.ts` draws on the score (`dragOnScore`, `tapScore`) and reads the stored marks (`waitForMarks`).
- `sheet-music-marks-share.scenario.ts` — a shared folder names the marks on its scores and leaves them out until `Include my marks on sheet music` is ticked, and an import adds a file's marks to those already on the score. `storeMarks` seeds marks, and `marks` on a mock bundle puts them in it.
- `sheet-music-attach.scenario.ts` — `Add to tracks` on a library score links it to two tracks at once, a track that has the file can't be chosen, and a track's sheet takes one `From your library`, which opens there.
- `sheet-music-scores.scenario.ts` — the full MusicXML arrangement as `.musicxml` and as `.mxl` (zipped in the scenario) and the MIDI arrangement turned into notation; each opens in the viewer with a chip per part.
- `score-pitch-marks.scenario.ts` — with the stem as the microphone and Pitch detection on, the open MusicXML and MIDI-derived scores mark the noteheads (`data-midi` 64, 61, 60 in the `style[data-score-pitch-marks]` rules) for E4, C♯4, C4 in turn, the marked notehead is painted in the accent colour, and Show other-octave matches adds more marks.
- `track-lead-in.scenario.ts` — track intros: the count and the start point, Resume with no intro, a playlist's next item counting in and `Skip intro`, a loop's own intro from the loop's start, a count twice as long at 0.50×, the Intro sheet's tap pad reading a tapped 120 BPM, and `Play intros` off.
- `track-lead-in-timing.matrix.scenario.ts` — where the count's clicks and the music land in the audio the page produces (the output tap): 500 ms apart and the track on the beat after two bars at 1.00×, 1000 ms and on the beat at 0.50×. Chromium; matrix lane.
- `punch-lead-in.scenario.ts` — a punch near the track's start: the sheet's note that a count fills the missing time, `Count in` naming the track's intro, `Counting in…` on the strip while the track waits, then the take from `In`.
- `practice-tools.scenario.ts` — the Practice tools tab and its menu, the piano keyboard and its controls, Close piano, and the playback screen's separately named `Playback practice tools` button (use `getByLabel('Practice tools', { exact: true })` for the tab).
- `piano.scenario.ts` / `piano-after-sign-in.scenario.ts` / `piano-during-playback.scenario.ts` — the piano in a new session that is not signed in, straight after signing in (the piano open before or after), and under a playing track: a held key is shown pressed and the audio tap hears its pitch. `drive: { completeSignIn: true, state: 'signed-out' | 'expired' }` makes the stub sign-in page send the browser back to the app with an access token, so Connect/Reconnect really signs in. `piano-helpers.ts` has `openPiano`, `holdKey`, `keyColor` and `expectTone`.
- `piano-pitch-highlight.scenario.ts` — with Pitch detection on and the stem as the microphone, the sung keys light up in view (E4, C♯4, C4), and an arrow names the note when the keyboard is scrolled out of view, in both directions.
- `pitch-full-view.scenario.ts` — the full-screen pitch tool: Open full view, the readout, holding a target note, zoom, the minimum volume, Stop, and Back to monitor.
- `drive-access-banner.scenario.ts` — issue #40, expired session: one single-line
  banner, quiet rows, Reconnect opens sign-in.
- `drive-access-chips.scenario.ts` — issue #40, authorised session: no banner,
  short chips only on the files with a problem.
- `track-rename.scenario.ts` — issue #42 (renaming from Tracks and Files, the
  copies prompt, the remembered choice), seeded with
  `buildTrackRenameMockLibrary` (folders and Files copies).

- `layout-classes.scenario.ts` — the guard for the shell's layout classes (issue #46): which layout each window size gets (upright phone, small phone, keyboard up, tablets, desktop: bottom tabs and the floating `+`; 844 × 390: side rail and header `+`), the 600 × 500 thresholds, and the hysteresis band. **Extend it with what must stay unchanged upright whenever a slice changes the wide-short layout.**
- `landscape-shell.scenario.ts` — the wide-short shell: the rail's four entries, switching screens, the header `+` in Files and Playlists, the Practice tools menu beside the rail, and turning upright.
- `landscape-safe-areas.scenario.ts` / `landscape-safe-area-viewers.scenario.ts` / `safe-area-helpers.ts` — Chromium's emulated safe-area insets (`Emulation.setSafeAreaInsetsOverride`): the rail and tab bar reach the screen edges, and sheets, the playback overlay, the viewers, dialogs and the snackbar keep their controls clear of the insets.
- `landscape-viewport.scenario.ts` — the page fills the window with the app background and `viewport-fit=cover`, through a rotation.
- `rtl-names.scenario.ts` — a Hebrew playlist name keeps the line around it left-to-right.
- `capture-landscape-views.ts` — not a test (no `.scenario.` in the name, so no lane runs it): captures the app's surfaces at 844 × 390 (a phone on its side) for design work, via `runScenario`'s `viewport` option. A state it cannot reach is logged as `SKIPPED` rather than failed. Output feeds `openspec/changes/landscape-mobile-layout/mockups/captures/`.

```sh
npm exec -- nx run mobile-rehearsal-player:build-browser-test
npx tsx tools/browser-session/track-rename.scenario.ts <outDir>   # one scenario, directly
npm exec -- nx run mobile-rehearsal-player:browser-test           # the default lane (builds first)
npm exec -- nx run mobile-rehearsal-player:browser-test --scenario=rename   # only files whose name contains "rename"
npm exec -- nx run mobile-rehearsal-player:browser-test-matrix    # the opt-in lane
```

`run-scenarios.ts` runs scenarios three at a time, runs every one to the end
(a failure does not hide the rest), and prints a timing line each plus a
summary. **Lanes:** `*.scenario.ts` is the default lane, run by CI on every
pull request. `*.matrix.scenario.ts` is for the slow or machine-sensitive
scenarios (device profiles, CPU throttling, sample rates, long tracks); name a
new one that way when it takes more than a few seconds or needs a quiet CPU.
It runs on demand: from the Actions tab (`Browser matrix` workflow), or by
putting the `browser-matrix` label on a pull request. The other browsers have
labels too (`browser-matrix-webkit`, `browser-matrix-firefox`; each runs the default
lane): adding a label runs just that browser, a push runs every browser whose label
is on, and the runs are PR checks (so a session can subscribe to them). Each
browser has its own concurrency group, so they do not cancel each other.

Other browsers: `run-scenarios.ts ... --browser=webkit` (or `firefox`; install it with
`npx playwright install webkit`), or the `Browser matrix` workflow's `browser` and `lane`
inputs. Chromium is the default and the only one on every PR. A scenario using the fake
microphone or CPU throttling needs Chromium by itself; add `requires: ['chromium']` to
`runScenario` for any other Chromium-only feature, and it prints `SKIP` under another browser.
`BROWSER_TEST_BROWSER` is how the choice reaches each scenario (`browser-choice.ts`).
The matrix lane runs the slowdown quality checks (`slowdown-quality.ts`) on `QUICK_PROFILES`
and `MATRIX_PROFILES` (`device-profiles.ts`).

The TypeScript here is checked by `nx run mobile-rehearsal-player:typecheck-browser-tests` (part of `lint`), using `tools/browser-session/tsconfig.json`.

CI runs `browser-test` in its own `browser` job, alongside the `main` job
(Chromium comes from `npx playwright install`; `playwright` is a pinned
devDependency). Screenshots land in `browser-session-output/` (ignored).

The browser build (`build-browser-test`) is the normal web export with a
placeholder Google web client id, so Reconnect is enabled without real credentials.

Without a `drive` account every saved track is unavailable, which is enough for library, playlist
and menu flows. Playback, recordings and pitch run on generated audio (`buildToneMedia`), the
stem fixture and the fake microphone. To cover another flow, add a `*.scenario.ts` (see the
`browser-tests` skill and Writing a scenario below) that builds a library and drives `session.page`.

## Writing a scenario

The shared `browser-tests` skill reads these conventions from here.

- One file per area and behavior, named `<area>-<behavior>.scenario.ts`. Copy the shape of the nearest scenario: `runScenario({ drive, library, mediaProbe, microphone, steps })`.
- Seed with the builders above, never inline objects. Serve audio with `buildToneMedia({ seconds })` (Drive `media` or `webFiles`), and scores and PDFs through `webFiles`.
- Locate by label, role or visible text, and add an `accessibilityLabel` to the app only when no stable accessible name exists. No test ids.
- Assert what the user sees and what the app saved (`session.readStored`, `readRecordedAudio`, `session.drive.store`). Call `pass('...')` per behavior and `shot('n-name')` at key states.
- Wait for conditions (`waitUntil`, `waitFor`, `waitForTrack`), not fixed sleeps. Poll for content drawn lazily, such as scores.
- A scenario that takes more than a few seconds, or needs a quiet CPU, is named `*.matrix.scenario.ts` and runs in the opt-in matrix lane.
- Every PR runs Chromium only; WebKit runs on demand. A scenario that needs a Chromium-only feature (fake microphone, CPU throttling) declares it, so it is skipped elsewhere instead of failing.
- Run a new scenario several times before committing. For browser-only failures in live debugging, use the `web-runtime-debugging` skill.
- When a step covers a scenario from an OpenSpec spec, put `// scenario: <Requirement> > <Scenario>` on its own line right above its check, with the spec's exact names. The `acceptance-tests` scenario check counts it when run with `--tests "tools/browser-session/*.scenario.ts"`. Older scenarios have no markers yet.
