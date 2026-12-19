## 1. Quick fixes (first PR)

- [x] 1.1 Plain track slider in place of the waveform for a source with no waveform capability; no note (design 2), with the browser scenario checking it
- [x] 1.2 `onAutoplayBlocked` shows the tap notice at once, and the notice says to tap play or the video (design 3), with a spec

## 2. A YouTube type (design 1)

- [ ] 2.1 `youtube` row kind in the Files model, with its icon and `YouTube` badge; `Tracks` leaves YouTube videos out, with specs
- [ ] 2.2 `YouTube` Library view beside `Composites`, listing every YouTube video, with `Add from YouTube` in its create menu
- [ ] 2.3 `YouTube` in the Files and search entity filters, with specs
- [ ] 2.4 Row and playback menus keep every supported action for the new row kind, with specs
- [ ] 2.5 Browser scenario: a YouTube video shows with its icon and badge, in the `YouTube` view and filter, and not under `Tracks`

## 3. Starting on open (design 3)

- [ ] 3.1 One `YT.Player` per session: later videos load with `cueVideoById` and play into it; disposing an engine stops and detaches it; errors after ready map to the unavailable notice; with specs
- [ ] 3.2 Manual check on an iPhone (Safari and the installed web app): the first video needs a tap, and later ones start on open

## 4. Small-video layout (design 4, if Moshe chooses it)

- [ ] 4.1 `YouTube video size` setting (`Large video`, `Small video`) and a toggle on the playback screen, with specs
- [ ] 4.2 Small layout: the player at 200 by 200 px with the transport, lyrics and markers beside or below it, in portrait and landscape

## 5. Lyrics from the description (design 5, if Moshe chooses it and adds a key)

- [ ] 5.1 `EXPO_PUBLIC_YOUTUBE_API_KEY` in the runtime config and the Pages build; the option hides without it
- [ ] 5.2 Description lookup client (`videos.list`, snippet), with links and hashtags trimmed; failures typed like the other lookups; with specs
- [ ] 5.3 `From the video's description` first in the lyrics lookup for a YouTube track
- [ ] 5.4 CSP `connect-src` already allows https hosts; confirm no change is needed
