## Context

Every library track today is a `DriveAudioSource` (`provider: 'google-drive'`, `audio-library-models/src/lib/rehearsal-domain.ts`). On the web the app downloads the file's bytes with the Drive token, plays them from a blob URL through the media element, and builds everything else on those bytes or on the element inside the app's own page:

- **Speed:** the element's `playbackRate` (any player could do this)
- **Pitch shift:** `createMediaElementSource` into the SoundTouch worklet
- **Waveform:** `decodeAudioData` on the downloaded bytes
- **Intros, punch count-in:** Web Audio scheduled against the element's clock
- **Recording overlay:** Web Audio kept in step with the element
- **Composites:** every stem decoded and mixed in Web Audio
- **Offline:** the bytes kept in IndexedDB
- **Lock screen, background:** the app's own media element and Media Session

A cross-origin iframe player (YouTube, Spotify) exposes none of this: the page can only send it commands and read its position. So anything played through such a player can use only speed and the time-based features (loops by polling, markers, lyrics, sheet music, the piano, pitch detection on the microphone with headphones).

## What each service allows (checked 2026-12-17)

### YouTube and YouTube Music

- **Linking / embedding:** the official IFrame Player API gives `playVideo`, `pauseVideo`, `seekTo`, `setPlaybackRate` (a request; `getAvailablePlaybackRates` lists what the video offers, typically 0.25x to 2x; loading a video resets it to 1), `getCurrentTime`, volume and mute, and playlist controls. No access to the audio stream. The embedded player "must have a viewport that is at least 200px by 200px", and browsers block unmuted playback without a user gesture (`onAutoplayBlocked`). Owners can turn embedding off for a video, which some music videos do.
- **Developer policies** (YouTube API Services Developer Policies, updated 2026-11-06): III.E.1 forbids to "download, import, backup, cache, or store copies of YouTube audiovisual content without YouTube's prior written approval" and making it viewable without a connection; III.I.7 forbids to "separate, isolate, or modify the audio or video components"; III.I.9 forbids features that "play content ... from a background player"; III.I.6 forbids to "modify, build upon, or block any portion or functionality of a YouTube player".
- **User terms:** the YouTube Terms of Service forbid users to "access, reproduce, download, distribute ... alter, modify" content except "as expressly authorized by the Service", and forbid circumventing the Service or accessing it by automated means.
- **YouTube Music** has no public developer API. A `music.youtube.com/watch?v=<id>` link names the same video id as YouTube, so the same embed plays it when the owner allows embedding.

### Spotify

- **Embeds (iFrame API):** an `EmbedController` with `loadUri`, `play`, `pause`, `resume`, `togglePlay`, `seek` (documented for podcast episodes), `restart`, and a `playback_update` event with position and duration. No speed, pitch or volume control. Listeners who are not signed in to Spotify in that browser hear previews rather than full tracks (reported widely on Spotify's developer forum).
- **Web Playback SDK:** full tracks in the page, but it "requires a Spotify Premium subscription", and since 2026-03-09 a development-mode app needs a Premium developer account and allows at most five authorised users per client id (Spotify developer blog, 2026-02-06); more needs Spotify's extended quota approval. Still no access to the audio.
- **Developer Terms** (last updated 2026-12-08): IV.3.1.1 "you may not create persistent copies of, store ... Spotify Content"; IV.3.2 no local caching beyond performance; IV.2.2.2 no "modifying, editing, altering, creating derivative works"; IV.2.2.3 no "stream ripping" or helping users capture audio.
- **Developer Policy** (effective 2027-01-07): "Do not permit any device or system to segue, mix, re-mix, or overlap any Spotify Content with any other audio content"; "Do not synchronize any sound recordings with any visual media"; streaming of music only for subscribers.
- **User Guidelines:** forbid "copying, reproducing, redistributing, 'ripping,' recording, transferring" content and circumventing Spotify's technology.

### Keeping a copy

Both services forbid it for apps and for users. Tools that do it work by scraping or by recording the stream, break when the services change, and expose the project to takedowns. The app will not include a downloader, and the docs will say why. The legitimate ways to get a file are outside these services: the director or arranger shares it, the singer buys a download (Bandcamp, iTunes and similar stores sell files), a creator offers a download link, or the singer owns the upload (YouTube Studio lets owners download their own videos). Option 1 accepts any of those files.

## Decisions

Moshe chose options 1, 2 and 3 on 2026-12-18.

1. **Device files go to Drive, not to a new local-only store.** A device file is uploaded to the user's Drive with the `drive.file` scope (the same consent the sheet music and recording uploads already ask for) and becomes a normal `DriveAudioSource`. Reasons: one source type keeps playback, offline, bundles and sharing unchanged; the library and backups already assume audio lives on Drive; a local-only track would vanish with the browser's storage and could not be shared. The Drive folder is chosen with the existing Drive folder picker, which opens at the last folder a device track went to (its own recent list, `drive-upload-track`), else My Drive. The entry point is `Add from this device` in the Files create menu, beside `Add tracks from Drive`, so the new track is filed in the Files folder on screen. Accepted types are the ones the player already plays; the size limit follows the resumable uploader rather than the 25 MB sheet music limit.
2. **Original links are track metadata, like sheet music links.** `originalLinks?: OriginalRecordingLink[]` on the saved track (`url`, `service: 'youtube' | 'youtube-music' | 'spotify' | 'web'`, optional `label`), at most 5. Loops and adjusted tracks read their owner's; bundles carry them. Parsing normalises `youtu.be`, `youtube.com/watch`, `/shorts`, `music.youtube.com` and `open.spotify.com/track|album|playlist` links, and keeps any other `https` address as `web`.
3. **Embeds use the services' official players unmodified.** YouTube through `www.youtube-nocookie.com/embed/<id>` (privacy-enhanced mode), Spotify through `open.spotify.com/embed/...`. Opening the embed pauses the practice track; nothing plays both at once, which keeps clear of Spotify's no-overlap rule. CSP gains `frame-src` for those two hosts (today `default-src 'self'` blocks frames). `Open in YouTube` / `Open in Spotify` is always offered too, since a phone plays these best in the service's own app.
4. **No downloader, no ripping, no scraping**, now or behind a flag.
5. **YouTube tracks are saved sources with a marker type, like composites.** A YouTube track is a saved source with `mimeType: 'video/x-youtube'`, `driveFileId: ''`, `youtubeVideoId`, the video's title as its name and the duration the player reports on first load; its id is `youtube:<videoId>`. This follows the composite precedent (a synthetic source chosen by `isCompositeSource`), so folders, tags, search, Recents, playlists, the queue, loops, markers, lyrics, sheet music and bundles take it with no new entity kind. Code that needs a Drive file (offline, waveform, Drive access checks, the import planner's reuse) skips it through `hasDriveFile` (neither a composite nor a YouTube track). As built, the source keeps `provider: 'google-drive'`: every reader of `provider` is a Drive path that a YouTube track already leaves through `hasDriveFile`, and a new provider value would have widened a type that many places switch on for no behavior; the marker mime type is what tells it apart. Saving needs no Google sign-in beyond the app's own; the title comes from YouTube's public oEmbed endpoint (`https://www.youtube.com/oembed?url=...`), with the link itself as the fallback name.
6. **A YouTube engine stands in for the media element.** The composite-aware player wrapper (`composite-aware-player.ts`) already routes `play`, `pause`, `seekTo`, volume, rate, progress and state to an active engine. It is generalised to any active stand-in engine, and a `YouTubeEngine` implements that surface over the IFrame API (`playVideo`, `pauseVideo`, `seekTo`, `setVolume`, `setPlaybackRate`, `getCurrentTime`, `getDuration`, `getPlayerState`). The IFrame API script is loaded once, on the first YouTube load, not at startup. Speed snaps to the nearest rate in `getAvailablePlaybackRates()` and the shaping UI shows the snapped value (as built: the Speed tile reads the played rate, and Speed & pitch notes it under the slider; the player's `onPlaybackRateChange` keeps it current; the session speed for other tracks is unchanged). Loops poll `getCurrentTime` every 250 ms and seek back at the loop end, so a loop end can overshoot by up to a quarter second; the loop editor says so.
7. **The player stays visible and unmodified.** The iframe is mounted on the playback screen above the transport at no less than 200 by 200 px (16:9 at the screen's width), and in landscape at the top of the Now Playing pane. The player must keep a 200 by 200 px viewport, which the portrait mini-player cannot give, so in portrait a YouTube track plays only while the playback screen is open: the mini-player's play opens the playback screen, and leaving the playback screen pauses the video. Scrolling the player out of view on the playback screen also pauses it, and scrolling it back carries on (as built). Nothing is drawn over the player, and its own controls and branding stay. Since `youtube-small-player`, minimizing keeps the video playing in a small player instead of pausing it.
8. **What a YouTube track does not offer, and why.** Pitch (no access to the sound), waveform (same; the band shows `Waveform not available for YouTube`), intros and punch count-in (cannot be timed against the player), recording (same), composite stems (same), `Keep offline` (YouTube's terms), background and lock-screen playback (YouTube's terms forbid a background player). Each control is hidden or disabled with that one-line reason, through a capability table in `audio-library-models` (`getSourceCapabilities`). The piano and pitch detection stay available; pitch detection keeps its headphones note.
9. **Where it is added, and where it runs (as built).** `Add from YouTube` sits in the Files create menu beside `Add from this device`, so the track is filed in the folder Files shows; the Add screen is about Drive. YouTube tracks play in the web app only for now: the IFrame API needs a browser page, and the native apps would need a WebView player (a follow-up). On native the add action is not offered. The screen stays awake while a YouTube track plays, as for any track, since a sleeping screen would hide YouTube's player and pause it; only the lock-screen (Media Session) controls are withheld.
10. **Privacy.** The embed loads from `www.youtube-nocookie.com`. The first `Add from YouTube` shows a one-time notice that playing a YouTube track loads YouTube's player, which YouTube's own terms and privacy policy cover.

## Risks

- A track uploaded from the device counts against the user's Drive storage; the sheet says where it goes and how big it is.
- Embedded players can be refused by the owner (YouTube errors 101 and 150) or show previews only (Spotify signed out); the sheet then offers `Open in YouTube` / `Open in Spotify`. A YouTube track whose video refuses embedding, is removed or private shows the reason where it plays (under the player, or as the playback issue when the video fails before it is ready) and points to `Open in YouTube` in its menu. As built, the track's library availability is not changed, because YouTube may allow the video again and nothing re-checks it.
- iOS Safari plays inline YouTube only after a tap inside the page; the first play of a YouTube track always comes from the user's tap, and queue advance into a YouTube track may need a second tap (`onAutoplayBlocked` shows `Tap play to continue`).
- Loop ends on a YouTube track are approximate (Decision 6).
- The services change their terms; the dates above say when they were read.

## Sources

- YouTube API Services Developer Policies: https://developers.google.com/youtube/terms/developer-policies
- YouTube Player API Reference for iframe Embeds: https://developers.google.com/youtube/js_api_reference
- YouTube Terms of Service: https://www.youtube.com/terms
- YouTube Help, Embed videos and playlists: https://support.google.com/youtube/answer/171780
- Spotify Developer Terms: https://developer.spotify.com/terms
- Spotify Developer Policy: https://developer.spotify.com/policy/
- Spotify iFrame API: https://developer.spotify.com/documentation/embeds/references/iframe-api
- Spotify Web Playback SDK: https://developer.spotify.com/documentation/web-playback-sdk
- Spotify developer blog, Update on Developer Access and Platform Security (2026-02-06): https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security
- Spotify User Guidelines: https://www.spotify.com/legal/user-guidelines
