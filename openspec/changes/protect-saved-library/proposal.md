## Why

The review before new testers ([findings.md](../ready-for-testers/findings.md)) found four ways the saved library can lose something, or look lost, without a word. They need a damaged store, a second open tab, or a removed song, so they are less likely in the first days than the ones in [ready-for-testers](../ready-for-testers/proposal.md).

- Library data that cannot be read is deleted at once (finding 35).
- A library that fails to load is shown as an empty one (finding 38).
- With the app open in two tabs, renaming a playlist in one puts back its old songs and drops the one added in the other (finding 39, repeated with a script).
- Removing a song leaves its stored copy on the device (finding 36).

## What Changes

- Unreadable data is set aside, not deleted, and the app says what happened and offers a restore from a backup.
- A failed load shows a message with `Try again`, never an empty library.
- Changes made in one open tab show up in the others, and a save changes only what the user changed.
- Removing a song clears its stored copy, and the confirmation says so.

## Capabilities

### Modified Capabilities

- `app-reliability` (new in `ready-for-testers`): unreadable data, a failed load, and two open tabs.
- `offline-audio-caching`: what happens to the stored copy of a removed song.

## Impact

- `packages/audio-library-runtime/src/lib/`: `practice-repository-storage.ts`, `loop-playlist-storage.ts`, and the repository's save calls.
- `packages/mobile-rehearsal-player/src/app/`: `library/saved-rehearsal-library/`, `library/playlists/`, `library/loops/`, `screens/recents/history.ts`, `library/offline/`.
- Stored data: one new key per set-aside collection. The library format does not change.
- Do it after `ready-for-testers` 5.3, which puts every save in one queue.
