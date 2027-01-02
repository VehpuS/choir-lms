Numbers in brackets are the findings in [findings.md](../ready-for-testers/findings.md).

## 1. Data that cannot be read

- [ ] 1.1 [35] Set unreadable collections aside instead of deleting them, keep the newest two, with specs for songs, loops, playlists, composites, sheet music and the file tree
- [ ] 1.2 [35] The message, with `Restore from a backup` and `Download the damaged data`
- [ ] 1.3 [38] Loaders that tell a failed read from an empty collection (`use-saved-rehearsal-library.ts`, `use-saved-loops.ts`, `use-saved-playlists.ts`, `screens/recents/history.ts`), and a `Try again` state in place of the empty library
- [ ] 1.4 [38] Hold saves while the load has failed, with a spec that a save never replaces a library that was not read

## 2. Two open tabs

- [ ] 2.1 [39] Playlist rename, add, remove and reorder as operations on the stored playlist, with the two-tab case as a spec (rename in one, add in the other, both kept)
- [ ] 2.2 [39] The same for loops and Files names and places, where a whole item is written from the page's copy
- [ ] 2.3 [39] Reload a collection that another tab changed, keeping the folder, the selection, open editors and playback
- [ ] 2.4 [39] A lock around each save where the browser has one
- [ ] 2.5 Browser scenario with two pages of one browser context

## 3. Copies on the device

- [ ] 3.1 [36] Clear a removed song's stored copy when nothing else uses the file, and say so with its size in the confirmation, for one song and for a selection
- [ ] 3.2 [36] Offer to clear the copies that earlier removals left, in Settings under offline storage

## 4. Verify

- [ ] 4.1 `lint`, `test`, the typechecks, and the browser tests in CI
