## Context

One YouTube player lives in a fixed host element under `body` and is laid over a slot (`external-music-sources` design 5 and 7, `youtube-track-type` design 3). Moving the iframe in the page would reload it, so the host never moves in the DOM. Until now only the playback screen had a slot, and closing it put the host away and paused the video.

Mock: [small-player.html](mockups/small-player.html).

## What YouTube's rules say (read 2026-12-29)

- Required Minimum Functionality: an embedded player's viewport is at least 200 by 200 px; no overlays, frames or other visual elements in front of any part of the player; no automatic playback until more than half of the player is visible.
- Developer Policies (updated 2026-11-06): III.I.9 forbids playing from "a player that is not displayed in the page, tab, or screen that the user is viewing"; III.I.6 and III.I.7 forbid changing the player and separating sound from picture.
- Neither mentions floating players. This one is visible, whole and unmodified.

## Decisions

1. **Several slots, one player.** Each place that can show the video claims it with a priority: over an open sheet or viewer, the playback screen, then the shell's corner or side pane. One frame loop lays the host over the highest claim. The host is put away only when a frame finds no claim, or finds its slot out of view for 0.4 s (the playback screen slides in from below), so handing over between two places never pauses the video. The host glides between them in a quarter of a second, at once under reduced motion.
2. **Whether the small player is wanted is kept while the full player is open.** It follows whether the video plays, so minimizing a playing video shows the small one at once and minimizing a paused one shows nothing. It then stays through a pause, until it is closed. Play from anywhere (a row, the mini-player, a key) brings it back: the engine holds a play until its player shows, and says so. A video YouTube will not play has nothing to show, so the playback screen opens and says why.
3. **Size and place.** 200 by 200 px on a phone; 356 by 200 px (16:9 at the least height) in a window at least 700 by 600. A strip of three 44 px buttons sits beside the video, since nothing may cover it. It starts at the bottom left of the content: the create button, the row menus and Practice tools are on the right. It can be dragged anywhere in the content, and stays there for the session.
4. **What is open says so.** `useVideoSurface` records each sheet, dialog, viewer and popover while it is open; the last one opened decides where the video goes:
   - a bottom sheet or dialog, and Up next and Speed & pitch upright: at the top of the window, with the sheet's height capped below it;
   - a side sheet: in the space beside it;
   - a full-screen viewer, and the loop editor on its side: in a corner over it, where it can be dragged;
   - a popover (Practice tools, the account menu): it stays put unless the two would overlap, then moves to a corner that is free.
     Where there is no room (a soft keyboard on a small phone, a dialog on a phone on its side, content too short beside the piano) the video waits, paused, and carries on after.
5. **Over a modal the video is drawn above it.** Modals are at `z-index` 9999 in `body`, so there the host and its strip go above that, the strip through a portal. In the shell both stay where they were, under modals.
6. **The side pane has its own slot**, above the title, with a smaller play button so everything fits at 340 px. When the practice tools take the pane's place the video goes to the corner of the content.
7. **A queue's next video stays small.** The shell tells an advance from a new start by the queue: an advance keeps the same list of items. A new start opens the playback screen, as before.
8. **`Listen to the original` closes the small player**, and a video on the playback screen waits behind it, so two players are never on screen.
9. **The browser's own picture-in-picture is not used.** The IFrame API has no call for it, the page cannot ask for it across origins, and moving the player to another window would reload it.

## Risks

- On an iPhone the first video still needs a tap on the video itself (`youtube-track-type` 3.2). The small player shows YouTube's own controls, so the tap works there too.
- The small player hides about three rows of a list on a phone. The lists get room at their end so the last rows can be scrolled clear of it.
- A sheet's height cap leaves little of a tall sheet on a small phone; it scrolls.
