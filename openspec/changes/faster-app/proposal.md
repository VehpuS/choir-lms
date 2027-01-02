## Why

The review before new testers ([findings.md](../ready-for-testers/findings.md)) measured the app with its own code and found that it does more work than it needs to, most of all during playback. Testers on older phones and slow connections would feel it first.

| Finding                                                  | Measured                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------- |
| 13. The whole app redraws twice a second during playback | 31 ms per redraw with 30 songs, 129 ms with 300, on a fast computer |
| 16. The first visit downloads everything                 | 1 MB of code for every screen, plus about 685 KB of piano sounds    |
| 17. Import saving slows as the library grows             | 300 songs into a library of 300 took 2.5 seconds                    |
| 18. The app cannot start without a connection            | even with songs kept offline                                        |
| 49. Security updates are waiting                         | 121 alerts on GitHub for the main branch, 1 critical and 66 high    |

## What Changes

- The play position is read only by the parts that show it, and long lists draw only the rows in view.
- Screens that are opened rarely, and the piano's sounds, load when they are needed.
- An import writes the library once per batch.
- The app itself is kept on the device, so it opens without a connection and plays the songs kept offline. This adds a service worker, which also decides when a new version takes over.
- The waiting dependency updates are brought in, and test tools stop counting as part of the app.

## Capabilities

### New Capabilities

- `app-performance`: how much work the app does during playback, at the first start and during an import, and starting without a connection.

## Impact

- `packages/mobile-rehearsal-player/src/app/`: `library/playback/hooks/use-saved-track-playback/`, `routing/`, the Library lists, `library/piano/`, `library/saved-rehearsal-library/drive-import-*`.
- `packages/audio-library-runtime/src/lib/`: batch saves.
- A service worker in the web export, its content policy (`src/config/web-content-security-policy.ts`), and the deploy workflow.
- `package.json` files and the lockfile, in pull requests of their own.
