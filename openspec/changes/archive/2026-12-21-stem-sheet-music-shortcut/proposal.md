## Why

In `composite-tracks` (task 12.20, 2026-11-09) the user decided that a stem whose track has sheet music should offer a `View` shortcut from the Mix panel's stem options. It was not built: the stem options sheet opens inside the playback sheet, and the sheet music viewer and manager open from their own host, so the shortcut needs a decided way to open the viewer from there. It was split out when `composite-tracks` was archived (its follow-up F.1).

While singing one part of a composite, the singer often wants that part's score. Today they have to leave the Mix panel and use the composite's `Sheet music` row, which lists every stem's files together.

## What Changes

- The stem options sheet shows a sheet music row when the stem's track has sheet music: `View sheet music` for one file, opening it in the full-screen viewer, and a way to choose when the track has more than one file.
- A stem whose track has no sheet music shows no row (adding sheet music stays on the track's own menu and the composite's `Sheet music`).
- Closing the viewer returns to where the user was (the playback sheet with the Mix panel), and playback keeps going.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `composite-tracks`: the stem options sheet offers the stem's sheet music.

## Impact

- `packages/mobile-rehearsal-player/src/app/library/composite/stem-options/` (model, sheet, host).
- `library/sheet-music/manager/sheet-music-host.tsx` and the saved-item request channel (a request that opens the viewer on a given source, or the track's manager).
- A browser scenario step in the composite scenario.
- Open questions in `design.md` are settled with the user before building.
