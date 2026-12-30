## Why

Minimizing the playback screen during a YouTube track pauses the video, because YouTube's rules do not allow its sound without its picture and the shell has nowhere to show the picture. So a singer cannot look anything up in the library, or open Up next, while a video plays.

The user asked (2026-12-29): "When minimizing the player with a YouTube video, we should show a small PiP player". He approved the mock the same day.

## What Changes

- Minimizing the playback screen while a YouTube video plays keeps it playing in a small player above the mini-player. Beside the video, never on it, are three buttons: open the full player, move, close.
- On a phone on its side the video sits at the top of the Now Playing pane instead, and covers nothing.
- Menus, sheets, Up next and Speed & pitch open below the video, and full-screen viewers (sheet music, lyrics) keep it in a corner. Today they cover a playing video, or pause it.
- The next YouTube video of a queue plays in the same small player. For any other track the small player goes away.
- Play in the mini-player starts a paused video in the small player, where it used to open the playback screen.

## Capabilities

### Modified Capabilities

- `mobile-practice-library`: YouTube tracks keep playing in a small player when the playback screen is minimized (`external-music-sources` had the video pause there).

## Impact

- New `src/app/components/floating-video/` (what is open over the shell, and the room a video needs) and `src/app/library/youtube/small-player/`.
- `library/youtube/player/`: more than one place can ask for the one YouTube player; the most important one gets it.
- `MotionModal`, `ModalSurfaceBase`, `BottomSheetSurface`, `PlaybackSurface`, the piano's full screen, and the Practice tools and account menus report themselves while they are open.
- The shell (`mobile-shell`, `NowPlayingPane`) and the end of the scrolling screens.
- `react-dom`, already installed for the web build, becomes a declared dependency of the app for its portal.
- README and `docs/mobile-cross-platform-audio-playback.md`.
