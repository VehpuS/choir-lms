## Context

Mocks: [protect-saved-library.html](mockups/protect-saved-library.html). The dialog for deleting a song is with the wording choices in [clearer-library.html](../clearer-library/mockups/clearer-library.html).

The library is kept in `localStorage`, one key per collection. `readStoredCollection` (`packages/audio-library-runtime/src/lib/practice-repository-storage.ts`, line 100) removes a collection it cannot parse. The load functions for songs, loops, playlists and recents return an empty list after a failed read. Each open page has its own state and its own save queue.

## Decisions

1. **Set aside, then tell.** The unreadable text moves to a key with the date in it, and the app keeps the newest two. The message offers `Restore from a backup` (the import flow that exists) and `Download the damaged data`, so the user or Moshe can still rescue it. Deleting first made every rescue impossible.
2. **An empty library and a failed load are different states.** The loaders return a result that says which it is. While the load has failed, `Add` and the save actions wait, because a save on top of a failed load could write a library that holds only the new item.
3. **Saves say what changed.** A playlist save writes the whole playlist from the page's copy today. Rename, add, remove and reorder become separate operations that read the stored playlist first, as markers and lyrics already do. This alone fixes the repeated case, without locks.
4. **The other tab is told.** The browser's `storage` event reaches every other tab of the same site. The library reloads the collection that changed, keeping the open folder, the selection and what is playing. A lock (`navigator.locks`) around a save covers the moment when two tabs save together; browsers without it skip the lock.
5. **Removing a song removes its copy**, unless another saved item (an adjusted track, a loop, a composite, a recording's overlay) still uses the same Drive file. The confirmation already lists what goes, so the copy's size is added there and not in a second question.

## Risks

- A message about damaged data can frighten. It says first what is safe: the files in Google Drive are not touched.
- Reloading a collection while the user edits it in the other tab could drop a half-typed name. Open editors keep their text and save it on top.
