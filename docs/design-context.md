# Design context: Choir LMS mobile rehearsal player

Read by the design skills (`design-audit`, `ui-consistency`, `laws-of-ux`, `ui-mocks`, `apple-hig`, `music-app-ui`). Keep it to facts and agreed rules. Mark unknowns `TODO`.

The rules below were moved here from this repo's own copies of those skills, which the shared versions from VehpuS/skills replaced.

## Product and users

- What the app does: `packages/mobile-rehearsal-player` is an Expo / React Native app that turns Google Drive audio into loop-based rehearsal playlists (see `README.md`).
- Who uses it, and where: choir singers rehearsing their parts, mostly on a phone. TODO: confirm.
- The main tasks: play a saved track, loop a passage, build and play playlists, add tracks from Drive.
- The feel it should have: native and intentional, like one system. TODO: in the owner's words.

## Platforms and frames

| Frame           | Size       | Notes                                           |
| --------------- | ---------- | ----------------------------------------------- |
| Phone portrait  | 390 × 844  | iOS first                                       |
| Phone landscape | 844 × 390  | see the `landscape-mobile-layout` change        |
| Web export      | 1440 × 900 | Expo web, also what the browser scenarios drive |

Platform conventions: Apple HIG on iOS (`apple-hig`). Accessibility target: WCAG 2.2 AA, 44 × 44 pt touch targets, light and dark themes.

## Design system

- Tokens and theme: `packages/mobile-rehearsal-player/src/app/utils/theme.ts`. No one-off colors outside the theme.
- Shell styles: `packages/mobile-rehearsal-player/src/app/routing/shell/mobile-shell-styles.ts`
- Icon set: Phosphor, only through `AppIcon` (`packages/mobile-rehearsal-player/src/app/components/app-icon`), which maps a semantic icon name to a glyph. Lint bans `@expo/vector-icons`. Add or reuse a name there rather than importing an icon package.
- Rules agreed so far:
  - The tabs are Library, Add and Recents. `Add` is the destination for Drive browsing, search and adding to the library; do not rename it back to `Search`, and do not bring back a Search tab. Search is an action inside Add and Library.
  - Entering Add does not focus the search field unless the user chose a search-first control.
  - Queue labels are `Play next` and `Add to queue` everywhere; never `Play after current`.
  - One primary action per surface; lower-frequency actions go in the overflow menu, opened by a vertical ellipsis in the same place on comparable surfaces. Queue actions come before navigation; destructive actions come last.
  - `library/components/folder-browser/` is the only folder-browsing surface, for library and Drive folders. Build pickers on `FolderPickerSheet` (or `FolderItemPickerSheet` to pick a file) and browsing views on its chrome.
  - A folder picker's commit button names the verb and the folder (`Move here, Concerts`, `Save here, Scores`). Refused destinations stay visible with the reason.
  - Every library folder picker offers `New folder`, right above the footer. A picker that is a screen (`EmbeddedFolderPicker`) fills it; what else the screen has to say goes in a fixed bar above `New folder` that opens in place of the folders, not in a scroll under them.
  - Recent destinations are shared by purpose: `library-move` (Move, Copy, quick move, Save to…), `library-import`, `drive-save`, `drive-export`. Reuse a purpose before adding one.
  - Tapping the mini-player expands the full playback surface, a resizable sheet with a grabber that swipes down to close.
  - Marks on sheet music are drawn over the score in the viewer's own scrolling element (`library/sheet-music/marks/`). Save a position in the music or on the page, never in pixels, and go through `MarksMap` to draw it.
  - A saved copy with marks (`library/sheet-music/marked-copy/`) lays a score out again on A4 pages. A new kind of mark is drawn in two places: `marks-svg.ts` for the screen and `paint-marks.ts` for the copy, from the same path strings.
  - Nothing covers a playing YouTube video (YouTube's terms). Build sheets, dialogs and viewers on `BottomSheetSurface`, `CenteredDialogCard` or `MotionModal`, which leave room for the small player; a popover drawn any other way uses `useVideoPopover`, and a full-screen `Modal` uses `useVideoSurface`.
  - Marquee text only for titles that overflow.
  - Loop state is shown by an icon or label change, not color alone.

## Surfaces

| Surface                                      | Files                                                         | Notes                                  |
| -------------------------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| App shell (tabs, mini-player, frame)         | `packages/mobile-rehearsal-player/src/app/routing/shell/`     |                                        |
| Recents                                      | `packages/mobile-rehearsal-player/src/app/screens/recents/`   | with and without an active mini-player |
| Add                                          | `packages/mobile-rehearsal-player/src/app/screens/add/`       | empty and populated                    |
| Library                                      | `packages/mobile-rehearsal-player/src/app/screens/library/`   | saved tracks, loops and playlists      |
| Now Playing                                  | `packages/mobile-rehearsal-player/src/app/routing/playback/`  |                                        |
| Queue                                        | `packages/mobile-rehearsal-player/src/app/routing/queue/`     |                                        |
| Loop builder                                 | `packages/mobile-rehearsal-player/src/app/library/loops/`     |                                        |
| Playlist menu and detail                     | `packages/mobile-rehearsal-player/src/app/library/playlists/` |                                        |
| Settings, offline files, Drive import review | `packages/mobile-rehearsal-player/src/app/screens/`           |                                        |

Screen copy lives next to each screen in `screen-copy.ts`.

## States to check

First load, empty, loading, full, error, offline, and the app's own: playing, mini-player active, looping, editing a playlist or loop.

## Mocks

- Folder: each OpenSpec change keeps its own in `openspec/changes/<change>/mockups/` (for example `landscape-mobile-layout`). See the `ui-mocks` skill.

## Running the app for a walkthrough

- Start: `npm --workspace packages/mobile-rehearsal-player run web` (Expo web on port 19007). Google sign-in is needed for real Drive data; ask the user to sign in.
- Without sign-in: the browser scenarios serve the web export with a mock library and mock Drive (`tools/browser-session/README.md`).

## Out of scope for design work

Change only with the user's approval of a behavior change:

- feature-owned library state in `library/saved-rehearsal-library/` and `library/**/hooks/`
- the playback runtime in `use-saved-track-playback`
- domain logic in `@org/audio-library-models` and `@org/audio-library-runtime`
- Drive discovery and sign-in
- playlist persistence and loop saving
- navigation, package boundaries and APIs

## Companion skills

`apple-hig`, `music-app-ui`, `laws-of-ux`, `ui-consistency`, `modern-web-guidance` (web export), `accessibility` (web export), `web-runtime-debugging` (browser-only failures).

## What emulation cannot show

Real iPhone audio (session category, interruptions, Control Center, background playback), haptics, the software keyboard, safe areas, VoiceOver.
