## Context

Mocks of the two changes that can be seen: [faster-app.html](mockups/faster-app.html).

`use-saved-track-playback/index.ts` (line 42) holds the play position in state at the app's top level and updates it every 500 ms, so each update draws every mounted screen. React Compiler is not on. The library lists are plain views inside one scroll view, so 300 rows are 300 mounted rows.

## Decisions

1. **The position moves to a small store** with a subscription, read by the seek bar, the time labels, the mini-player's progress, the loop editor and the lyrics or score follow. Everything else gets playback state without the position, which changes only on a press or a new song. This comes first: it removes most of the cost without touching the lists.
2. **Then the lists.** Rows are memoized, and lists of more than about 50 rows draw a window around the viewport. The sticky selection headers and the folder rows that stay on top limit which list component fits, so a short trial decides between React Native's `FlatList` and `content-visibility` on the web.
3. **Split by what is opened.** Settings, the loop editor, composites, sheet music drawing, recording and the agent tools are loaded on first use. The loader from `ready-for-testers` 6.2 handles a part that is missing after a release, so that task comes first.
4. **Piano sounds** load when the piano or a tappable score is opened, and when the phone is idle on Wi-Fi after that. The first key may wait a moment; the key shows that it is loading. `piano-first-sound-on-launch` loads them early on purpose, to make the first key sound on an iPhone; the unlock step it added must stay.
5. **The service worker keeps the app's own files only.** Audio, scores and recordings already have their own storage. A new version is downloaded beside the old one and takes over at the next start, or when the person presses `Reload`, so the files of the open version stay available for as long as it is open. That also closes finding 37 for good; `ready-for-testers` handles it until then.
6. **Updates in small pull requests.** The five open Dependabot pull requests first, then what is left, sorted by whether the code reaches the browser. `jest-expo` moves to the development dependencies; most alerts are in build and test tools and never reach a user.

## Budgets

- Under 8 ms per position update with 300 songs, measured as the review did.
- Under 600 KB of compressed code before the Library shows.
- 300 songs imported into 300 in under half a second of saving.

## Risks

- A service worker that caches wrongly can hold people on an old version. Keep a switch that removes it at the next visit, and try the deploy on a test address first.
- On iOS a service worker's files can be deleted like the library's. The app must still start from the network when that happens.
