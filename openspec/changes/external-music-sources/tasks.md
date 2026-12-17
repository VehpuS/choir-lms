## 0. Decision

- [ ] 0.1 Moshe picks the options to build (recommended: 1 device files and 2 original links; 3 YouTube link tracks later or never; 4 and 5 not built)

## 1. Device files (option 1)

- [ ] 1.1 Accepted audio types and size limit as a pure model in the app, with specs
- [ ] 1.2 Upload an audio file to a chosen Drive folder with the resumable uploader (`google-drive`), with specs
- [ ] 1.3 `From this device` in Add (web file input), saving the uploaded file as a track, then `Move…` / `Open`
- [ ] 1.4 Browser scenario: choose a file, upload into the mock Drive, play it
- [ ] 1.5 Native document picker (follow-up; native has no upload path yet)

## 2. Original recording links (option 2)

- [ ] 2.1 `OriginalRecordingLink` model, URL parsing for YouTube, YouTube Music, Spotify and web links, with specs
- [ ] 2.2 `originalLinks` on saved tracks, read through loops and adjusted tracks, in bundles (format, parser, upgrade), with specs
- [ ] 2.3 Links manager sheet (`Original recording` after `Sheet music` in the track, loop and playback menus)
- [ ] 2.4 `Listen to the original` sheet: official embed for YouTube and Spotify, pauses the practice track, `Open in <service>`
- [ ] 2.5 CSP `frame-src` for `www.youtube-nocookie.com` and `open.spotify.com`, with the CSP spec updated
- [ ] 2.6 Browser scenarios for the manager and the embed sheet (embed hosts declared, iframe stubbed)
- [ ] 2.7 README section and playback doc note on why the app does not save copies from streaming services
