## Why

YouTube tracks landed in `external-music-sources` (PR #148). After using them, Moshe sent five notes (2026-12-19):

1. In Files a YouTube track looks like any other track. It should be its own kind of item, with its own view, filters and icon, while still taking most track actions.
2. The waveform shows "Waveform not available for YouTube". A plain track slider is enough.
3. Opening a YouTube track from Files doesn't start it playing. It should behave like a track.
4. He would like to play only the sound of a video, like YouTube Music's audio mode, with the default chosen in Settings.
5. A video's description often holds the lyrics, so it should be one more place the lyrics lookup checks.

## What Changes

- **A YouTube type.** YouTube videos get their own row kind in Files with a video icon and a `YouTube` label, a `YouTube` view in the Library beside `Composites`, and a `YouTube` choice in the Files and search filters. They keep loops, markers, lyrics, sheet music, tags, playlists, the queue and Recents.
- **Plain track slider (built in this change's first PR).** A YouTube track's waveform is a single line that fills as it plays and scrubs like the waveform, with markers on it. No note.
- **Starting on open.** The app already asks YouTube's player to play when a video opens. Browsers that block a play no tap started (Safari on iPhone above all) leave it waiting. The notice now shows as soon as the player reports the block and says to tap play or the video (built in the first PR). The rest of the plan keeps one YouTube player for the session, so after the first tap later videos start by themselves (design 3).
- **Audio only is not possible; a small video is.** YouTube's rules forbid separating a video's sound from its picture and playing from a player the user can't see. The plan offers a small-video layout instead (the player at YouTube's 200 by 200 px minimum, the transport and lyrics larger), with the default set in Settings (design 4). **Needs Moshe's choice.**
- **Lyrics from the description.** Reading a video's description needs the YouTube Data API and a key. With one, the lyrics lookup offers the description as a source for YouTube tracks (design 5). **Needs Moshe's choice and a key.**

Not included: native YouTube playback (`native-playback-follow-ups` 1.17).
