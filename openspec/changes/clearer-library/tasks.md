Numbers in brackets are the findings in [findings.md](../ready-for-testers/findings.md).

## 0. Mocks and choices

- [x] 0.1 Mocks in `mockups/clearer-library.html` for the view strip with `More`, playlist rows, loop rows, the song menu, Hebrew rows, the desktop width and the other screens this change touches
- [ ] 0.2 Moshe's answers to the open questions and about the mocks, written into `design.md`

## 1. Order and place

- [ ] 1.1 [14] One name comparison that sorts numbers as numbers, used by every list (`library-files-model/sort.ts`, `browse-source-group-model.ts`, `saved-loop-sort-model.ts` and the rest)
- [ ] 1.2 [19] `savedAt` on saved songs, in library files and backups too, and `Date added` that uses it
- [ ] 1.3 [20] Closing a playlist or going back returns to the same place in the list; a reload keeps the view, the folder and the last song

## 2. Add

- [ ] 2.1 [15] Switching between `My Drive` and `Shared with you` runs the search again for the words in the field
- [ ] 2.2 [21] `Show in Add` scrolls to the song and marks its row for a moment
- [ ] 2.3 [26] `From this device` says that the file is saved to Google Drive, before the tap, for audio and for scores
- [ ] 2.4 [48] One Drive request helper that waits and tries again when Google is too busy, used for browsing, searching, importing, sharing checks and offline saves, with specs for 429 and both kinds of 403

## 3. Words and menus

- [ ] 3.1 [24] The account menu: the signed-in account's address, `Sign out` and `Sign in again`
- [ ] 3.2 [25] Replace the developer words, and check the rest of the copy files for more
- [ ] 3.3 [22] The two removals say what stays, in the menu and in the confirmation, as the sheet music message does
- [ ] 3.4 [23] The song menu: one name per thing, `Add to playlist`, `Make loop`, `Sheet music` and `Keep offline` first, and the rest in three groups that open a second level
- [ ] 3.5 [30] The view strip with four views and `More`, and one way to add things from the Library
- [ ] 3.6 Write the chosen words into `docs/design-context.md`

## 4. Rows and dates

- [ ] 4.1 [27] Rows keep the icon, the name and the details on one side, and only the text runs right to left
- [ ] 4.2 [28] Playlist rows with the handle and the menu, and `Move up` and `Move down` in the menu
- [ ] 4.3 [29] Loops as rows, and one date helper for Library, Add, Recents, tags and recordings
- [ ] 4.4 [33] A readable width on wide windows, and one marked tab when the piano is open

## 5. Player and practice

- [ ] 5.1 [32] The full player keeps its height while a song is prepared
- [ ] 5.2 [32] A close button on the mini-player while it is paused, and closing it by swiping it down
- [ ] 5.3 [46] A YouTube video that cannot play here: no Play, skip or seek that does nothing, a state that says so instead of `Paused`, `Open in YouTube`, and the queue moves on to the next song
- [ ] 5.4 [47] Keep the screen on while pitch detection listens without a song playing, and while a take waits with playback paused (`hooks/use-best-effort-keep-awake.web.ts`)
- [ ] 5.5 [31] Labels on the score viewer's icons, and the hint about two fingers the first time someone draws

## 6. Verify

- [ ] 6.1 Browser scenarios for the remembered place, the repeated search, a busy Drive, the removed playlist buttons and a video that cannot play
- [ ] 6.2 Moshe on his phone: Hebrew names, the view strip, closing the mini-player, and a warm-up with pitch detection and no song
- [ ] 6.3 `lint`, `test`, the typechecks, and the browser tests in CI
