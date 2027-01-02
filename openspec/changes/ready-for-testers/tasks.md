Numbers in brackets are the findings in [findings.md](findings.md).

## 0. Mocks first

- [x] 0.1 Mock the new states in `mockups/ready-for-testers.html`: Add signed out, the sign-in problems, the storage note, the floating messages, the update notice and the crash screen
- [ ] 0.2 Moshe's answers about those mocks and the open questions, written into `design.md`

## 1. Connecting Google Drive

- [ ] 1.1 [1] `Connect` on the Add status card (`library/drive/components/drive-discovery-panel.tsx`) for both roots, and the Library banner when nothing is saved yet (`status-cards.tsx`), with specs for the model
- [ ] 1.2 [5] Show why a sign-in did not finish, in the account menu and in Add: closed by the person, blocked window, refused by Google, no connection (`auth/google-drive/`, where `authorization.ts` already knows the reason)
- [ ] 1.3 [5] Check every permission the app needs, not only one of two (`packages/google-drive/src/lib/google-drive-core.ts`). With the Drive box left unticked, say `Google Drive access wasn't ticked` and offer to sign in again
- [ ] 1.4 [5] One line that the app is invite-only for now and how to ask (open question 1)
- [ ] 1.5 [5] Moshe: set the app's name on Google's consent page, which reads `vehpus.github.io` today
- [ ] 1.6 Browser scenarios: Add signed out, and a sign-in that comes back without Drive access

## 2. Finding shared songs

- [ ] 2.1 [2] Search inside shared folders from the `Shared with you` root, with results arriving as folders are read, a limit, and a status line that says what was searched (`packages/google-drive/src/lib/drive-file-queries.ts`, `drive-folder-descendants.ts`)
- [ ] 2.2 [2] Include files owned by others in the `My Drive` search, kept to paths that end in My Drive
- [ ] 2.3 [7] Library search matches each word on its own, in any order, and ignores accents, in every view that filters by text (`library/search/utils/saved-library-search-view-model.ts`, `library-files-model/build-search-rows.ts`, tags, recordings); each matched word is highlighted
- [ ] 2.4 [7] Put the cursor in the search field when the person presses a search button in Library or Add (entering Add on its own still does not)
- [ ] 2.5 Specs, and browser scenarios for a song two folders down in a shared folder and for `evening tenor`

## 3. Coming back after an hour

- [ ] 3.1 [4] One function for the state of a Drive-backed row, used by Files, Tracks, loops and composites; remove the sentence and `Track unavailable` from Files rows while the session is ended
- [ ] 3.2 [4] A tap on a quiet row signs in and then plays that song, in every view
- [ ] 3.3 [4] Composites say that Drive is disconnected instead of `Every stem is missing` (`library/composite/list/composites-library-model.ts`)
- [ ] 3.4 [8] Playing a playlist while signed out offers to sign in, instead of blaming the playlist
- [ ] 3.5 Browser scenario: a session that ends with Files open

## 4. Names, details and messages

- [ ] 4.1 [3] Add `name`, `intro` and `originalLinks` to the fields a person owns on a saved song (`saved-rehearsal-library/view-model.ts`), with a test for each and one that fails for an unlisted field
- [ ] 4.2 [8] Show the messages above the lists in Add and Library as the floating toast, with a close button; problems stay until closed, and a message leaves when its cause is gone
- [ ] 4.3 [8] Saving several songs in a row updates one message (`3 songs saved`)
- [ ] 4.4 [11] The Tracks view counts the songs it shows, and says where the YouTube songs are when it has none (`saved-rehearsal-library-section/index.tsx`, `status-card-visibility.ts`)
- [ ] 4.5 Browser scenarios: rename then play with the folder open in Add, save three songs without the rows moving, a library with only a YouTube song

## 5. Keeping what people make

- [ ] 5.1 [6] Move the recordings, score marks, waveform and prepared-stem stores onto `createIdbConnection` (`storage/indexed-db-kit.ts`), with a spec for each that closes the connection and saves again
- [ ] 5.2 [6] When a save still fails, keep the take or the marks in memory, say so, and offer `Try again`
- [ ] 5.3 [12] Send imports, Files moves, loops and playlists through the library save queue, one batch at a time, with the specs that lost a marker in 37 of 40 timings
- [ ] 5.4 [9] Ask for persistent storage at the first library save, and show the one-time note where the browser may still delete it, with how to add the app to the Home Screen and `Back up to Drive`
- [ ] 5.5 [9] Put the same line in a short part for testers in the README, and in the text Moshe sends with an invite

## 6. New versions, crashes and reports

- [ ] 6.1 [37] Write `version.json` at build time and show the version in Settings
- [ ] 6.2 [37] One loader for the parts that load on demand: retry once, then `Choir LMS was updated` with `Reload`, or a connection message with `Try again`; the score viewer stops calling this an unreadable file (`library/sheet-music/renderers/`, `viewer/model.ts`, `musicxml-text.ts`, `score-copy-source.web.ts`, `intro-score-tone.ts`, `copy-text.ts`)
- [ ] 6.3 [37] Say when a new version is out after the app returns to the front, without reloading during playback, a recording, an import or an offline save
- [ ] 6.4 [10] A crash screen around each tab and around the whole app, with `Reload`, `Report a problem` and a word that the library is safe; keep the small player alive when a tab fails
- [ ] 6.5 [10] `Report a problem` in Settings, with a field for what happened, the version, browser and screen size filled in, nothing from the library, and `Copy report` (open question 2)
- [ ] 6.6 Browser scenarios: a missing score engine file, and a screen that throws

## 7. Verify

- [ ] 7.1 Moshe, on his iPhone: record a take and draw a score mark, lock the phone for five minutes, then do both again
- [ ] 7.2 Moshe, with a second Google account: sign in with the Drive box unticked, and sign in with an account that is not invited
- [ ] 7.3 `lint`, `test`, the typechecks, and the browser tests in CI
