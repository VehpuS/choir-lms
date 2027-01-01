## Context

A track or composite holds up to 10 `SheetMusicSource` links (`track-sheet-music`). The full-screen viewer takes a list of sources and an owner's name, and already carries its own piano and pitch monitor. It never needed playback: it can be open with nothing loaded, with a disabled play button. What is missing is a home for sheet music that has no track.

Mock: [sheet-music-library.html](mockups/sheet-music-library.html).

Status: Moshe approved the mock and the plan on 2027-01-01 ("The mock looks great. Proceed").

## Decisions

1. **A saved score is a library entity.** `LibrarySheetMusic` is `{ id, source: SheetMusicSource, createdAt }`, in its own stored collection `sheet-music`, read through a tolerant parser like composites. The tree gets the entity kind `sheet-music`, so folders, move, rename and delete come from the existing Files operations. It is not a `PlayableItemKind`: it stays out of the queue, playlists, `Select` play actions and loops.
   A score has one name: renaming it in Files renames the record. When its folder already holds that name (a track is often called what its score is), it shows there as `<name> (sheet music)`. A rename is refused when the folder it is done in has the name; the score's links elsewhere get that form where they would clash.
2. **It stores a link, never the file.** The same rule as on tracks: Drive files and web links. `From this device` uploads to a Drive folder the user picks, through the existing Save to Drive flow. A local-only store would vanish with the browser's storage and could not be shared (`external-music-sources` design 1).
3. **`Copy to library` copies the link and its settings.** Label, format, part selection and PDF layout are copied into a new record with a new id. Afterwards the two are separate: an edit, a rename or a removal of one leaves the other alone. The Drive file is the same one.
4. **One record per file.** A file already in the library is not added twice: the add flow says `Already in your library as …`, and `Copy to library` is not offered for it. Matching is by Drive file id or by URL (`findDuplicateSheetMusic`).
5. **The `Sheet music` view shows each file once.** Rows are built from saved records plus every track's and composite's sources, merged by location. A file that is saved and also linked shows under `In your library` with `On 2 tracks`. The rest shows under `Only on tracks`, with the track's name, or the count when there are several. Copying from a row with several owners takes the settings of the first one listed.
6. **The view sits third in the switcher**, after `Tracks`, so it is on screen on a phone without scrolling.
7. **Opening goes through one host.** `SheetMusicHost` gets a third kind of target beside a track and a composite: a saved score, a one-item list whose writes go to the saved record. A row under `Only on tracks` opens its track's viewer on that source, so part choices are saved on the track.
8. **The toolbar follows whether anything is loaded.** With nothing loaded, `Pitch detection` and `Piano` are direct buttons and there is no play button; `Recording` needs a track, so it has no place there. With an item loaded, the toolbar is as today (`Practice tools` and play). The rule is the same however the viewer was opened.
9. **The zoom value is hidden in a narrow window.** The toolbar's seven 44 px buttons then fit one row at 390 px. The value stays announced to screen readers.
10. **A saved score does not follow a playing track's pitch shift.** It belongs to no track, so notes are marked at their written pitch.
11. **Backups and shares carry saved sheet music** in an optional `sheetMusic` list of the bundle. The format stays at version 1: unknown fields are ignored and older bundles have none. Import reuses a saved score with the same location, under the name it has here.
12. **Offline.** Kept scores are stored by Drive file id today, and only together with a track's audio. Saved sheet music gets its own `Keep offline`; a file kept for both is released only when neither needs it.

## Parked

- `From your library` when adding sheet music to a track or composite, the reverse of `Copy to library`.
- Tags on saved sheet music, and sheet music in Recents.

## Risks

- `sheet-music` is a new kind in every exhaustive switch over entity kinds. The type checker finds them; the bulk actions and drag selection need specs of their own.
- A `library-tree` written by this build and read by an older cached build: the older one drops links of a kind it does not know. The records stay, and the next sync places them in the root.
