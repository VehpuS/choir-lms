## Why

Singers find practice tracks on YouTube (part-predominant videos made by arrangers and other choirs) and want to rehearse against the original recording, which is usually on Spotify, YouTube or YouTube Music. Today every library track is a Google Drive audio file, so none of these can be added.

**Status: decided 2026-12-18.** Moshe chose options 1, 2 and 3: device files, original-recording links, and YouTube link tracks. Options 4 and 5 are not built. `design.md` has the research and sources; `tasks.md` is the build plan.

## The short version

The app's practice features (pitch shift, the waveform, intros, recording over a track, composites, offline) all work because the app holds the audio itself. YouTube and Spotify only let another app _control_ their own player (play, pause, seek, and on YouTube the speed). They never hand over the sound, and both forbid saving a copy. So a YouTube or Spotify track can be in the library, but only as a lighter kind of item, and a saved copy of their audio is off the table.

## Options

1. **Add a file from this device (recommended, first).** The Files create menu gets `Add from this device`: pick an audio file (MP3, M4A, WAV, ...), the app uploads it to a Drive folder the user picks (`drive.file` scope) and saves it as an ordinary track. Every feature works, offline included. This covers practice tracks that come as files (from the director, the arranger, a bought download, a creator's own download link) and is the legal path for "keep a copy". It reuses the sheet music `Save to Drive` device-file flow and the resumable uploader recordings already use.
2. **Original-recording links on a track (recommended, first).** A saved track can carry up to a few links to the original on YouTube, YouTube Music or Spotify, like it carries sheet music links. `Listen to the original` opens it in the service's own app, or in the official embedded player inside a sheet. Cheap, inside every service's terms, and it answers "practice with the original" for most singers, who compare by ear rather than sing over it.
3. **YouTube link tracks (optional, second).** A new library item kind that plays a YouTube (or YouTube Music) video through the official IFrame player shown on the playback screen. It can play, pause, seek, change speed (0.25x to 2x, whatever the video offers), loop A to B, and take markers and lyrics. It cannot shift pitch, draw a waveform, play intros in sync, record over, join a composite, play offline, or keep playing with the screen off or the app in the background. The player must stay visible and at least 200 by 200 px.
4. **Spotify link tracks (not recommended).** Full songs play in-app only for Spotify Premium listeners, and the SDK route needs every singer authorised in the app's Spotify developer account (five users in development mode) until Spotify grants extended access. No speed or pitch control, and Spotify's policy forbids mixing its audio with other audio, which rules out recording over or count-ins. Option 2 already covers Spotify well.
5. **Download a copy from YouTube or Spotify (ruled out).** Both services' terms forbid it (YouTube Terms of Service, YouTube API Services Developer Policies III.E.1 and III.I.7; Spotify User Guidelines, Spotify Developer Terms IV.2.2.3), it needs scraping or ripping tools that break often, and the recordings are copyrighted. The app will not offer it.

**Recommendation (at the time of writing):** build 1 and 2 now, decide on 3 after using them for a while. **Decision:** build 1, 2 and 3, in that order of tasks: 2, 1, then 3.

## What Changes

- The Files create menu gains `Add from this device`, which uploads an audio file to Drive and saves it as a track in the folder shown.
- A track gains `Original recording` links (YouTube, YouTube Music, Spotify, or any web address), shown in the track, loop and playback menus after `Sheet music`, carried by loops and adjusted tracks like lyrics, and included in bundles.
- `Listen to the original` opens a link in the service's app or browser, or plays the official embed in a sheet, which pauses the practice track while it plays.

- The Files create menu gains `Add from YouTube` (web app): paste a YouTube or YouTube Music link, and the video is saved as a YouTube track (badge `YouTube`). It sits in Files, Tracks, search, tags, Recents, playlists and the queue like any track, and takes loops, markers, lyrics, sheet music and original links.
- A YouTube track plays through the official YouTube player, shown on the playback screen (and as a small visible player in landscape's Now Playing pane), with play, pause, seek, speed (the rates the video offers), repeat, loops (A to B, checked about four times a second) and marker jumps. Pitch, the waveform, intros, recording, composites, `Keep offline` and the lock screen are not offered for it, and each says why where its control would be. It pauses when the app goes to the background.

Not included: Spotify playback in the app (option 4) and any download from a streaming service (option 5).

## Capabilities

### Modified Capabilities

- `mobile-practice-library`: adding audio from the device; original-recording links on a track; YouTube tracks.

## Impact

- `audio-library-models`: an `originalLinks` field on a saved track (URL, detected service, label), link parsing for YouTube, YouTube Music and Spotify URLs, bundle format and parser.
- `google-drive`: reuse the resumable uploader for audio into an app folder.
- `mobile-rehearsal-player`: `Add from this device` in the Files create menu (web file input; native document picker later), the links manager sheet, the `Listen to the original` sheet with the official embeds, CSP `frame-src` for `www.youtube-nocookie.com` and `open.spotify.com`.
- YouTube tracks: a widened saved-source model (a marker mime type and `youtubeVideoId`), a YouTube engine that stands in for the media element through the player wrapper composites already use, capability checks on the playback screen, bundle support, CSP `script-src https://www.youtube.com` for the IFrame API loader.
- Browser scenarios: device upload into the mock Drive, links manager, embed sheet, and a YouTube track played through a stubbed IFrame API (no network).
