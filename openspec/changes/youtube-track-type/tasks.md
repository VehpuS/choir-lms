## 1. Quick fixes (first PR)

- [x] 1.1 Plain track slider in place of the waveform for a source with no waveform capability; no note (design 2), with the browser scenario checking it
- [x] 1.2 `onAutoplayBlocked` shows the tap notice at once, and the notice says to tap play or the video (design 3), with a spec

## 2. A YouTube type (design 1)

- [x] 2.1 A YouTube video's Files row: the `video-outline` icon (Phosphor `MonitorPlay`) and `YouTube` leading its meta line; the row stays a track row in the model; `Tracks` leaves YouTube videos out (`resolveViewSources`), with specs
- [x] 2.2 `YouTube` Library view after `Composites`, listing every YouTube video with the Tracks list, sort and search; heading `Saved YouTube videos (n)`; an empty line pointing to `Add from YouTube`, with specs
- [x] 2.3 `YouTube` in the Files and search entity filters (`resolveSourceEntityType`), with specs
- [x] 2.4 Row and playback menus keep every supported action: unchanged, since the row stays a track row
- [x] 2.5 Browser scenario: the `YouTube` view lists the video and `Tracks` leaves it out

## 3. Starting on open (design 3)

- [x] 3.1 One `YT.Player` per session: later videos load with `cueVideoById` and play into it; disposing an engine stops and detaches it; errors after ready map to the unavailable notice; with specs
- [ ] 3.2 Manual check on an iPhone (Safari and the installed web app): the first video needs a tap, and later ones start on open

## 4. Small-video layout (design 4, chosen by Moshe 2026-12-20)

- [x] 4.1 `YouTube` Settings page with a `Small video` switch (`youtube-video-size.ts`, stored on the device), and `Smaller video` / `Larger video` under the player, changing the same choice; with specs and the browser scenario
- [x] 4.2 Small layout: the player a centred 200 by 200 px square; the transport, lyrics and markers take the space it frees, in portrait and landscape

## 5. Lyrics from the description (design 5, if Moshe chooses it and adds a key)

- [ ] 5.1 `EXPO_PUBLIC_YOUTUBE_API_KEY` in the runtime config and the Pages build; the option hides without it
- [ ] 5.2 Description lookup client (`videos.list`, snippet), with links and hashtags trimmed; failures typed like the other lookups; with specs
- [ ] 5.3 `From the video's description` first in the lyrics lookup for a YouTube track
- [ ] 5.4 CSP `connect-src` already allows https hosts; confirm no change is needed
