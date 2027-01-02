## Context

Evidence for each finding is in [findings.md](findings.md). Mocks: [ready-for-testers.html](mockups/ready-for-testers.html). Code paths below are under `packages/mobile-rehearsal-player/src/app/` unless they start with `packages/`.

## Decisions

1. **Tracks is the model for an ended session.** The specs already ask for one banner and quiet rows (`mobile-practice-library`, "Drive session and file access problems are shown once, in one line"), and Tracks does that. Files and composites work out the state on their own (`view-model.ts`, `composites-library-model.ts`). They move to the same function, so the views cannot drift apart again.
2. **Search inside shared folders by walking them.** Google's `sharedWithMe` matches only the items shared directly. The app already walks a folder's subfolders when one is open (`drive-folder-descendants.ts`), so the root search does the same for each shared folder and shows results as they arrive. My Drive search drops `'me' in owners` and checks instead that a result's path ends in My Drive, because files that others own inside the user's folders belong there.
3. **A walk has a limit, and says so.** Someone with hundreds of shared folders would wait a long time. The walk stops at a set number of folders, and the status line says which part was searched. Today's message ("no match") is wrong when the search did not look inside.
4. **What a person owns on a song is one list.** `SAVED_TRACK_OWNED_FIELDS` gains `name`, `intro` and `originalLinks`. A test builds a saved song with every optional field and fails when a field is in neither the "owned" nor the "from Drive" list, so the next new field cannot be forgotten.
5. **Messages use the floating toast the app already has** (`library-success-toast.tsx`, which also leaves room for the YouTube player). This changes a requirement: the spec calls the message after a save in Add a persistent card. A card above the list moves the rows by about 114 px when it appears and again when it goes, so the next tap lands on the wrong song. The toast stays until it is closed or replaced when it reports a problem, and closes by itself after a success.
6. **One storage helper.** `storage/indexed-db-kit.ts` already reopens a closed connection for the offline songs. The recordings, marks, waveform and prepared-stem stores move onto it instead of gaining four copies of the same recovery.
7. **The import waits in the same queue as every other save** (`enqueueLibraryWrite`), one batch at a time, so an edit gets its turn between batches. Files moves, loops and playlists join the queue too.
8. **A file that is missing after a release is not a bad score.** GitHub Pages replaces the app's files on every release, and the parts that load on demand (the score engines, pdf.js, zip, MIDI, clipboard) have new names each time. All five old names were gone from the live site when checked. The loaders get one shared wrapper: retry once, then compare the page's version with the published one. If they differ, the app offers `Reload`; if not, it is a connection problem with `Try again`. The app never reloads by itself, since that would stop playback or a recording.
9. **The published version is a small file** (`version.json`, written at build time with the commit and date), read when a part fails to load and when the app returns to the front after an hour or more. The same value is the version line in Settings.
10. **The note about browser storage shows once, at the first save**, when asking for persistent storage was refused or the app runs in Safari outside the Home Screen. Before that there is nothing to lose, and later is too late.

## Open questions for Moshe

Each has a default, so the work can start without an answer.

1. How does someone ask for an invite? Default: `Ask the person who sent you the app`.
2. Where does `Report a problem` go? Default: the tester copies the report and sends it to whoever invited them, in the chat they already share. A GitHub issue would collect reports in one list, but it needs an account and anyone can read it.
3. Should the storage note also suggest a Drive backup every so often? Default: once at the first save, and again after 20 new items without a backup.

## Risks

- Walking shared folders costs many Drive requests. `clearer-library` plans how the app waits when Google says it is too busy (finding 48); do that first if the walk meets the limit in practice.
- Changing the sign-in checks can lock out someone who is connected today. Keep a connection that can list files as connected, whatever the granted list says.
- The storage recovery can only be fully checked on a real iPhone (task 7.1).
