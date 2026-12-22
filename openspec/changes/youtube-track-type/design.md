## Context

`external-music-sources` made a YouTube video a saved source with `mimeType: 'video/x-youtube'` and no Drive file (its design 5), played by a `YouTubeEngine` over the official IFrame player (design 6), shown on the playback screen at 200 by 200 px or more (design 7). Capabilities a YouTube track lacks are gated by `getSourceCapabilities`. This change is Moshe's five notes on that work (proposal).

## Decisions

1. **A YouTube type, following the composite precedent.** Composites are already their own row kind in the Files model (`kind: 'composite'`), their own Library view (`detail-mode.ts`: Files, Tracks, Loops, Playlists, Composites) and their own search filter (`Composites`). YouTube videos follow the same pattern:
   - a video icon on its Files row (Phosphor's `MonitorPlay`, not YouTube's logo, whose use YouTube's brand rules restrict) and `YouTube` leading its meta line, where a track shows nothing or `Adjusted track`. As built, the row stays a track row inside the Files model, so every track action, selection and bulk operation keeps working with no new branch; only its presentation and the filters tell it apart;
   - a `YouTube` Library view after `Composites`, listing every YouTube video in the library whatever folder it's in, with the Tracks view's list, sort and search. With none yet, it says to use `Add from YouTube` in a folder's add menu (as built: the Library views have no create menu of their own);
   - `YouTube` in the Files entity filter and the search entity filter; `Tracks` no longer lists YouTube videos, since they are their own type;
   - the row menus keep every action a YouTube track supports today (play, queue, playlist, tags, lyrics, sheet music, markers, loops, rename, move, remove, `Open in YouTube`).
     The source shape does not change (still a source with the marker mime type), so bundles, playlists, loops and Recents are untouched. Only the views that list and filter items change.

2. **A plain track slider.** `PlaybackWaveform` draws a single line, filled to the playhead, when the source has no waveform capability. It keeps the scrub gestures, markers and the playhead. The capability's reason is no longer shown under the waveform. Built in the first PR.

3. **Starting on open: one player per session.** The engine already calls `playVideo` once the player is ready and on screen. A browser can still block a play that no tap started:
   - Chrome and Edge allow it once the user has interacted with the app, because the IFrame API's iframe delegates autoplay.
   - Safari (on iPhone above all) lets a video in another site's frame start with sound only after a tap inside the frame.
     The engine now listens to `onAutoplayBlocked` and shows the notice at once, saying to tap play or the video (first PR). To make later videos start by themselves, the loader keeps one `YT.Player` for the session and loads each video into it (`cueVideoById`, then `playVideo`), instead of building and destroying a player per track. A video element that played once after a tap may play again. Disposing an engine stops and detaches it from the shared player, and an error before the first ready still destroys the player. This needs checking on an iPhone, since no test here can reproduce Safari's rule.

4. **No audio-only mode; a small-video layout instead (needs Moshe's choice).** YouTube API Services Developer Policies forbid it:
   - III.I.7: to "separate, isolate, or modify the audio or video components of any YouTube audiovisual content";
   - III.I.9: features that play content "from a background player", defined as "a player that is not displayed in the page, tab, or screen that the user is viewing";
   - III.I.6: to "modify, build upon, or block any portion or functionality of a YouTube player".
     The IFrame API also requires an embedded player's viewport to be at least 200 by 200 px. So the app cannot hide the video or play only its sound. What it can offer is a layout choice:
   - `Large video` (today: the player at the screen's width);
   - `Small video` (the player at 200 by 200 px, with the transport, lyrics and markers taking the rest).
     A `YouTube video size` setting picks the default, and the playback screen has a toggle to switch while playing. As built: Settings has a `YouTube` page (web only) with a `Small video` switch, and the button under the player (`Smaller video` / `Larger video`) changes the same device-wide choice, so the last size used stays. A small player is a 200 by 200 px square, centred; YouTube letterboxes the video inside it. The rest of the playback screen flows into the space it frees, in portrait and in landscape's Now Playing pane.

5. **Lyrics from the description (needs Moshe's choice and a key).**
   - **What it needs.** oEmbed (used for the title) does not return the description, and the IFrame API does not expose it. Reading the page itself is blocked by the browser and the policies forbid scraping. So it needs the YouTube Data API: `videos.list?part=snippet&id=<videoId>`, one quota unit per call out of 10,000 a day by default, with an API key restricted to the web app's address and to the YouTube Data API. The key would live in the build's environment (`EXPO_PUBLIC_YOUTUBE_API_KEY`) like the Google client IDs.
   - **How it works.** With a key, the lyrics editor's lookup lists `From the video's description` first for a YouTube track. It shows the description's lines, with the links and hashtags trimmed, for the user to keep or edit.
   - **The 30-day rule.** Policies III.E.4 say API data stored without the user's authorization may be kept no longer than 30 days before it is refreshed or deleted. So the lookup shows the description but does not save it as API data. What the user saves is their own lyrics text, as with any lookup result.
   - **Without a key.** The option does not appear.

## Risks

- Design 3 rests on Safari letting a reused video element play without a new tap. If it does not, the notice stays the way to start a video, and the plan says so.
- A shared player means a video's error now arrives on an already-ready player (`onError` after `cueVideoById`). The engine must map it to the unavailable notice the same way.
