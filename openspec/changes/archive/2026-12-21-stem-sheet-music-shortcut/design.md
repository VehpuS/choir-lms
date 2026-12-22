## Context

- The stem options sheet (`library/composite/stem-options/`) opens from a stem row's `Options` in the Mix panel, inside the playback sheet. It already has `Show original track`, which closes playback and reveals the track in Library.
- `SheetMusicHost` opens the sheet music manager when a menu sends a `sheet-music` (track or loop) or `composite-sheet-music` request over the saved-item request channel, and the full-screen viewer from a source's `View` inside the manager.
- Row menus outside playback already send these requests, so the host does not depend on playback. What is missing is a request that goes straight to one source's viewer, and a decision on what the shortcut opens.

## Goals / Non-Goals

**Goals:** reach a stem's own sheet music from its options in one or two taps, without stopping playback.

**Non-Goals:** adding or editing sheet music from the stem options; lyrics (they already switch by stem, see `composite-tracks` 12.21); native (web first, as for composites).

## Decisions (proposed, confirm with the user)

1. **One file opens the viewer at once.** The row reads `View sheet music` and opens the full-screen viewer on that source.
2. **Several files open the track's manager.** The row reads `Sheet music (N)` and opens the track's own manager list, where each file has its `View`. Alternative: a small chooser inside the stem options sheet.
3. **A new request action.** `sheet-music-view` with the track id and source id, handled by `SheetMusicHost`, so the stem options sheet does not import the viewer.
4. **Playback stays.** The stem options sheet closes; the viewer opens over the playback sheet; closing the viewer shows the playback sheet again.

## Choices built (chosen by the user 2026-12-18)

- Placement: the row has its own group under the offset, above `Remove this stem` and `Show original track`.
- Several files: the track's manager list (Decision 2), not an in-sheet chooser.
- The composite's own sheet music: not here; it stays on the composite's `Sheet music`.
- A file the viewer cannot show (a MuseScore file or a plain link) opens outside the app, as the manager's `View` does.

## Open Questions

- Row placement: above `Show original track`, or grouped with it as a "This stem's track" section?
- For several files, the manager list (Decision 2) or an in-sheet chooser?
- Should the composite's own sheet music (added to the composite, not a stem) be reachable here too? Proposed: no, it stays on the composite's `Sheet music`.

## Risks

- Stacking the viewer over the playback sheet may need the same modal handling as the playback overflow's `Sheet music`; check on a phone-width preview.
