## 0. Decision

- [x] 0.1 Moshe picks the options to build: 1 device files, 2 original links, 3 YouTube tracks (2026-12-18); 4 and 5 not built

## 1. Original recording links (option 2)

- [x] 1.1 `OriginalRecordingLink` model and URL parsing for YouTube, YouTube Music, Spotify and web links (`audio-library-models`), with specs
- [x] 1.2 `originalLinks` on saved tracks, read through loops and adjusted tracks, in bundles (format, parser, upgrade), with specs
- [x] 1.3 Links manager sheet (`Original recording` after `Sheet music` in the track, loop and playback menus)
- [x] 1.4 `Listen to the original` sheet: official embed for YouTube and Spotify, pauses the practice track, `Open in <service>`
- [x] 1.5 CSP `frame-src` for `www.youtube-nocookie.com` and `open.spotify.com`, with the CSP spec updated
- [x] 1.6 Browser scenarios for the manager and the embed sheet (embed hosts declared, iframe stubbed)

## 2. Device files (option 1)

- [x] 2.1 Accepted audio types and size limit as a pure model in the app, with specs (`device-tracks/device-track-file-model`: the player's extensions, 200 MB)
- [x] 2.2 Upload an audio file to a chosen Drive folder with the resumable uploader (`google-drive`), with specs (`device-track-flow-model`, `use-device-track-upload`: progress, cancel, retry continues the session, a failed add is retried without uploading again)
- [x] 2.3 `Add from this device` in the Files create menu beside `Add tracks from Drive` (web file input), saving the uploaded file as a track filed in the folder Files shows
- [x] 2.4 Browser scenario `device-tracks`: a refused file, an audio file uploaded in two chunks to the Drive folder picked, filed in the Files folder, played, folder remembered

## 3. YouTube tracks (option 3)

- [x] 3.1 YouTube video link parsing (`youtu.be`, `watch`, `shorts`, `music.youtube.com`), `isYouTubeSource`, `createYouTubeSource`, `getSourceCapabilities` (`audio-library-models`), with specs
- [x] 3.2 Library and bundle support: a YouTube source saves, files, tags, searches and round-trips through a bundle; Drive-only paths (offline, waveform, access checks, import reuse) skip it, with specs
- [x] 3.3 `Add from YouTube` in the Files create menu (as built; design 9): paste a link, fetch the title from YouTube oEmbed (fallback: the link), one-time notice, save
- [x] 3.4 Generalise the composite-aware player wrapper to any active stand-in engine, with specs
- [x] 3.5 `YouTubeEngine` over the IFrame API (lazy script load, transport, snapped rates, state and errors), with specs against a fake player
- [x] 3.6 Playback screen: the visible player at 200 by 200 px or more, portrait mini-player opens the playback screen, pause on leaving it and on going to the background, landscape Now Playing pane
- [x] 3.7 Loops and marker jumps by polling, `Tap play to continue` when autoplay is blocked
- [x] 3.8 Capability gating: pitch, waveform, intros, recording, composites, `Keep offline`, Media Session and wake lock, each with its reason
- [x] 3.9 Unavailable videos (errors 100, 101, 150) marked with the reason and `Open in YouTube`
- [x] 3.10 CSP `script-src https://www.youtube.com` and `frame-src` for the IFrame API, with the CSP spec updated
- [x] 3.11 Browser scenarios: add from a link, play, pause, seek, speed, gating, with a stubbed IFrame API and no network
- [ ] 3.12 Browser scenario: a YouTube loop wrapping at its end against the stub's clock (the loop range and the quarter-second check are covered by unit specs for now)
- [x] 3.13 Speed readout shows the rate YouTube plays (0.80× set plays as 0.75×), from the snapped rate and the player's `onPlaybackRateChange`, without changing the session speed for other tracks; with specs
- [x] 3.14 A video scrolled out of view pauses and carries on when scrolled back; leaving the playback screen or the app still pauses until play is pressed; with specs

## 4. Docs

- [x] 4.1 README sections (adding from the device, original links, YouTube tracks) and a playback doc section on the YouTube engine and why the app never saves copies from streaming services

## Follow-ups

- [ ] F.1 Native document picker for `Add from this device` (native has no upload path yet)
- [ ] F.2 PWA share target so a file or a YouTube link shared from another Android app opens `Add` (iOS has no web share target)
- [ ] F.3 YouTube tracks in the native app: a `YouTubeEngine` over an embedded IFrame player (for example `react-native-youtube-iframe` in a WebView) behind the same engine slot, with the same capability gating; until then native does not offer `Add from YouTube` (design 9)
- [ ] F.4 Browser scenario for the speed readout: the stub reports a snapped rate and the tile and Speed & pitch note read it
