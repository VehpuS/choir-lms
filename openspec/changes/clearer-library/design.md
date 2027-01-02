## Context

Mocks: [clearer-library.html](mockups/clearer-library.html).

Several of these change what Moshe sees every day, so each screen change starts with a mock, and the words are his to choose. The tables below are suggestions.

## Decisions

1. **One comparison for names** (`localeCompare` with `numeric: true`), exported from one place and used by Files, browse groups, loops, folders, tags, scores and the access guide. Recordings already sort this way, and so does Add.
2. **`savedAt` is written when a song is saved.** A song stores only the Drive file's change date today, so nothing else can tell when it was added. Songs saved before this change have no date and sort after the dated ones, by name; their Drive date would mix two meanings again.
3. **The place is remembered per view** for the session, and the open folder and view across a reload. The last song comes back in the mini-player, paused, without signing in or downloading anything.
4. **Waiting for Google.** One helper in `packages/google-drive` tries again after 429, 5xx and the 403 answers that mean "too many requests", with growing waits and at most four tries. Saving offline and the sharing check use the same reading of a 403, which both treat as "no access" today. Uploads already have part of this (`drive-file-upload.ts`, line 19).
5. **The view strip keeps four views** (Files, Tracks, Playlists, Loops) as buttons, which the specs ask for, and puts Sheet music, Composites, YouTube, Recordings and Tags behind `More`, which shows the chosen view's name when one of them is open. Views with nothing in them stay in the menu, dimmed, so that people learn that they exist.
6. **A playlist row shows the drag handle and the menu.** The specs ask for up and down buttons on every row as well; they leave about 90 px less for the name, so the voice part is cut off on a phone. `Move up` and `Move down` go into the menu beside `Move to position`, which keeps a way to reorder without dragging.
7. **The screen lock follows the microphone.** Scores, lyrics, playback and offline saves already hold the screen on. Listening stops when the app is hidden, so a phone that goes dark ends a warm-up after about half a minute.

## Words

| Today                   | Suggested               | Why                                                       |
| ----------------------- | ----------------------- | --------------------------------------------------------- |
| Forget session          | Sign out                | the usual word; the dialog still asks about offline files |
| Refresh authorization   | Sign in again           | what happens                                              |
| Open Drive session menu | Account                 | shorter for screen readers                                |
| Saved rehearsal tracks  | Saved songs             |                                                           |
| MVP audio set           | supported audio files   |                                                           |
| track links             | songs                   |                                                           |
| library files location  | folder                  |                                                           |
| Add lead-in / Intro     | Intro                   | one name for one thing                                    |
| Original recording      | Original version        | not confused with the user's own recordings               |
| Delete from folder      | Remove from this folder | the song stays in the library when it is elsewhere too    |
| Remove from library     | Delete from library     | the stronger one; the Google Drive file stays             |

## Open questions for Moshe

1. The words in the table.
2. Which four views stay as buttons.
3. Loops as rows like everything else, or everything as cards. Default: rows.
4. The date format. Default: `2 Jan 2027`, with `Today` and `Yesterday` in Recents and Recordings.

## Risks

- Changing menu words breaks browser scenarios that find controls by name. Change the words in one pull request of their own.
- Remembering the last song could surprise someone who shares a computer. It is cleared on sign-out.
