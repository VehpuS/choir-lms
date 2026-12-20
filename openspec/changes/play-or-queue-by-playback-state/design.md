## Context

"Something is playing" is `activePlayableItem !== null` everywhere it is checked today (`canQueue` in the selection services, `canQueueAsNext` in row menus and Recents). A paused item still counts: it has a queue the pair can join. This change keeps that test.

Survey of where the pair appears (main at 9616efb):

| Surface                                                                                                     | Play option     | Pair while nothing plays (before)           | After                      |
| ----------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------- | -------------------------- |
| Library saved track, loop, composite rows; Files links; YouTube and device tracks (shared saved-item menus) | Row play button | Hidden                                      | Unchanged                  |
| Recents track, loop, composite row menu                                                                     | Row play button | Disabled                                    | Hidden                     |
| Recents playlist row menu (`Queue playlist`)                                                                | Row play button | Disabled                                    | Hidden                     |
| Recording row menu (Recordings panel, Library `Recordings` view)                                            | `Play` menu row | Disabled                                    | Hidden                     |
| Library bulk bars (all views)                                                                               | None            | Disabled ("Start playing something first…") | `Play` instead of the pair |
| `Recordings` bulk bar                                                                                       | None            | Disabled ("Start playing something…")       | `Play` instead of the pair |

## Decisions

1. **Hidden, not disabled.** Where a play control exists, a disabled pair only says "not now" about something the play control already does. Leaving them out matches the Library row menus.
2. **Bulk `Play` takes the pair's place.** While nothing plays the bar shows `Play` first, then `Add to playlist` and `Save as playlist`, so the bar keeps its three visible actions. While something plays the bar shows `Play next` and `Add to queue` as today and no `Play`, so the bar does not change mid-playback and starting a selection never replaces a queue the user is listening to by accident.
3. **`Play` plays the effective items as a new queue.** It expands folders and playlists and asks the playlist and repeat questions exactly as `Play next` does, then starts a transient queue in display order (`toggleItemQueuePlayback`, the same start `Play all` uses). Unavailable items are left out and counted in the confirmation (`Playing`, "N items playing in order.").
4. **Recordings bulk `Play`** plays the selected recordings that can still play, in selection order, through the same queue start.

## Follow-ups (not in this change)

- Offering `Play` (replace the queue) in the bulk bar's overflow while something is playing, if wanted.
