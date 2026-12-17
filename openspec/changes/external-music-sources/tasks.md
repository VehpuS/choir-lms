## 0. Decision

- [x] 0.1 Moshe picks the options to build: 1 device files, 2 original links, 3 YouTube tracks (2026-12-18); 4 and 5 not built

## 1. Original recording links (option 2)

- [ ] 1.1 `OriginalRecordingLink` model and URL parsing for YouTube, YouTube Music, Spotify and web links (`audio-library-models`), with specs
- [ ] 1.2 `originalLinks` on saved tracks, read through loops and adjusted tracks, in bundles (format, parser, upgrade), with specs
- [ ] 1.3 Links manager sheet (`Original recording` after `Sheet music` in the track, loop and playback menus)
- [ ] 1.4 `Listen to the original` sheet: official embed for YouTube and Spotify, pauses the practice track, `Open in <service>`
- [ ] 1.5 CSP `frame-src` for `www.youtube-nocookie.com` and `open.spotify.com`, with the CSP spec updated
- [ ] 1.6 Browser scenarios for the manager and the embed sheet (embed hosts declared, iframe stubbed)

## 2. Device files (option 1)

- [ ] 2.1 Accepted audio types and size limit as a pure model in the app, with specs
- [ ] 2.2 Upload an audio file to a chosen Drive folder with the resumable uploader (`google-drive`), with specs
- [ ] 2.3 `From this device` in Add (web file input), saving the uploaded file as a track, then `Move…` / `Open`
- [ ] 2.4 Browser scenario: choose a file, upload into the mock Drive, play it

## 3. YouTube tracks (option 3)

- [ ] 3.1 YouTube video link parsing (`youtu.be`, `watch`, `shorts`, `music.youtube.com`), `isYouTubeSource`, `createYouTubeSource`, `getSourceCapabilities` (`audio-library-models`), with specs
- [ ] 3.2 Library and bundle support: a YouTube source saves, files, tags, searches and round-trips through a bundle; Drive-only paths (offline, waveform, access checks, import reuse) skip it, with specs
- [ ] 3.3 `From YouTube` in Add: paste a link, fetch the title from YouTube oEmbed (fallback: the link), one-time notice, save
- [ ] 3.4 Generalise the composite-aware player wrapper to any active stand-in engine, with specs
- [ ] 3.5 `YouTubeEngine` over the IFrame API (lazy script load, transport, snapped rates, state and errors), with specs against a fake player
- [ ] 3.6 Playback screen: the visible player at 200 by 200 px or more, portrait mini-player opens the playback screen, pause on leaving it and on going to the background, landscape Now Playing pane
- [ ] 3.7 Loops and marker jumps by polling, `Tap play to continue` when autoplay is blocked
- [ ] 3.8 Capability gating: pitch, waveform, intros, recording, composites, `Keep offline`, Media Session and wake lock, each with its reason
- [ ] 3.9 Unavailable videos (errors 100, 101, 150) marked with the reason and `Open in YouTube`
- [ ] 3.10 CSP `script-src https://www.youtube.com` and `frame-src` for the IFrame API, with the CSP spec updated
- [ ] 3.11 Browser scenarios: add from a link, play, seek, speed, loop, gating, with a stubbed IFrame API and no network

## 4. Docs

- [ ] 4.1 README sections (adding from the device, original links, YouTube tracks) and a playback doc section on the YouTube engine and why the app never saves copies from streaming services

## Follow-ups

- [ ] F.1 Native document picker for `From this device` (native has no upload path yet)
- [ ] F.2 PWA share target so a file or a YouTube link shared from another Android app opens `Add` (iOS has no web share target)
