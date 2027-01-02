## Why

The review before new testers ([findings.md](../ready-for-testers/findings.md)) found places where the app works but makes people guess: lists in a surprising order, the same thing with two names, messages that leave out the reason, and controls that look alike but do different things. None of them stops a rehearsal. Together they decide whether a new person feels at home.

This change holds 20 findings: 14, 15, 19 to 33, 46, 47 and 48.

## What Changes

- **Order and place:** names with numbers sort by number, `Date added` is the day a song was saved, and the library remembers the open folder and the place in a list.
- **Add:** switching between `My Drive` and `Shared with you` runs the search again, `Show in Add` points at the song, `From this device` says that it needs Google Drive, and the app waits and tries again when Google is too busy.
- **Wording:** plain words for the account menu, the removals, the intro and the messages that still speak like a developer.
- **Menus and views:** the song menu groups what is used rarely, and the nine library views become four and a menu.
- **Looks:** one shape for list rows, one date format, and rows with Hebrew names that stay on one side.
- **Player:** it keeps its height while a song is prepared, the mini-player can be closed, and a video that cannot play says so without dead buttons.
- **Practice:** the screen stays on while the app listens to the microphone.
- **Score viewer:** icons have labels, and a first-time hint says that two fingers scroll while drawing.
- **Desktop:** lists have a readable width, and one tab is marked.

## Capabilities

### Modified Capabilities

- `mobile-library-organization`: sorting, the remembered place, removals, the song menu and the view switcher.
- `mobile-practice-library`: the Add tab's search, `Show in Add`, adding from the device, and a busy Google Drive.
- `mobile-rehearsal-player-ui`: wording, row and date formats, right-to-left names, the player's height and close button, videos that cannot play, and the desktop width.
- `mobile-rehearsal-player-usability`: what a playlist row shows.
- `track-sheet-music`: labels and the drawing hint.
- `pitch-detection`: the screen while listening.

## Impact

- `packages/mobile-rehearsal-player/src/app/`: `library/components/`, `library/saved-rehearsal-library/library-files-model/`, `library/drive/`, `library/playlists/`, `library/sheet-music/viewer/`, `library/youtube/`, `library/pitch/`, `auth/google-drive/components/drive-session-menu/`, `routing/playback/`, `routing/shell/`, `screens/recents/`.
- `packages/google-drive/src/lib/`: one request helper that waits and tries again.
- `packages/audio-library-models`: an optional `savedAt` on a saved song, also in library files and backups. Older data has none (design decision 2).
- `docs/design-context.md`: the words chosen here go into its list of agreed rules.
