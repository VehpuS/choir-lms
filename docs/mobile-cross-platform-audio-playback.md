# Mobile Cross-Platform Audio Playback

This document explains how the mobile rehearsal player implements cross-platform playback with `react-native-track-player` and web runtime support that depends on `shaka-player`.

## Summary

- Native iOS and Android playback uses `react-native-track-player` directly.
- Web playback also uses `react-native-track-player` (web runtime), but media loading is patched so authenticated Google Drive requests can be fetched with headers and replayed as blob URLs.
- Background and lock-screen transport controls are bridged through a module-level command handler so native remote events can drive the active React playback controller.

## Why `shaka-player` Is in This App

- `shaka-player` is included as a direct dependency of `@org/mobile-rehearsal-player` to satisfy the web runtime path used by `react-native-track-player`.
- Without this dependency, Expo web/export can fail during module resolution before render.
- The app code does not import `shaka-player` directly; it is required by the TrackPlayer web stack.

## Playback Architecture

```mermaid
flowchart TD
  UI[useSavedTrackPlayback hook]
  Controller[Saved track playback controller]
  Runtime[TrackPlayer runtime wrapper]
  Interop[TrackPlayer interop layer]
  Service[Background playback service]
  Bridge[Remote command bridge]
  Player[react-native-track-player]
  WebPatch[Web blob patch layer]
  Drive[Google Drive media endpoint]

  UI --> Controller
  Controller --> Runtime
  Runtime --> Interop
  Interop --> Player
  Interop --> WebPatch
  WebPatch --> Drive
  Service --> Bridge
  Bridge --> Controller
  Player --> Service
```

## Key Modules

- App entry and service registration:
  - `packages/mobile-rehearsal-player/index.js`
- TrackPlayer interop and environment detection:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-player-interop.ts`
- Web runtime patching (header fetch -> blob URL -> cleanup):
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-player-web-load.ts`
- Web media download (streamed progress, slow flag, abort on reset) and its progress store:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-web-download.ts`
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-download-progress.ts`
- Playback shaping engine, pitch capability, and the web pitch graph:
  - `packages/mobile-rehearsal-player/src/app/library/playback/shaping/`
- Track lead-in (web only; see [Track Lead-in](#track-lead-in-web)):
  - `packages/mobile-rehearsal-player/src/app/library/intro/lead-in/`
  - `packages/mobile-rehearsal-player/src/app/library/playback/audio-graph/`
  - `packages/audio-mixing/src/lib/lead-in-plan.ts`
- Recording overlay (web only; see [Recording Overlay](#recording-overlay-web)):
  - `packages/mobile-rehearsal-player/src/app/library/recording/overlay/`
  - `packages/audio-mixing/src/lib/sync-controller.ts`
- Player setup and capability sync:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-player-runtime.ts`
- Playback request construction (Drive URL + auth headers):
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-playback-view-model.ts`
- Runtime load/play/pause/seek commands:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-playback-controller/runtime-core.ts`
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-playback-controller/runtime-commands.ts`
- Remote command bridge:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-playback-remote-controls.ts`
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/saved-track-playback-service.ts`
- Hook that binds playback state/effects and remote handlers:
  - `packages/mobile-rehearsal-player/src/app/library/playback/hooks/use-saved-track-playback/effects.ts`

## Platform Behavior

### Native iOS and Android

- `resolveSavedTrackPlayerSupport` loads TrackPlayer unless runtime detection identifies Expo Go.
- `ensureSavedTrackPlayerReady` calls `setupPlayer` once and applies base transport capabilities.
- `syncSavedTrackPlayerCapabilities` enables queue next/previous controls when a playlist session is active.
- `registerSavedTrackPlayerPlaybackService` wires TrackPlayer remote events to the app service.

### Web

- Interop applies the web patch only when `Platform.OS === 'web'` and browser APIs are present.
- Tracks with auth headers are fetched manually, converted to blob URLs, and passed into TrackPlayer runtime calls.
- Blob URLs are tracked and revoked on `reset` and `stop` to avoid leaks.
- `reset` and `stop` also abort any download still in flight, so a superseded load rejects with an abort error (which the controller ignores) instead of adding a stale track.
- A player-level load patch updates the media element source for blob playback (`window.rntp`).

### Expo Go Guardrail

- Playback is intentionally disabled in Expo Go because native TrackPlayer is unavailable there.
- Interop returns a stable unsupported state and message so UI can degrade gracefully.

## Remote Control Flow

1. App startup registers `savedTrackPlaybackService` via `registerPlaybackService`.
2. The service subscribes to TrackPlayer remote events (`RemotePlay`, `RemotePause`, `RemoteNext`, `RemotePrevious`).
3. Those events dispatch module-level remote commands.
4. `useSavedTrackPlayback` registers handlers that call the active controller methods.

This separation keeps background service code lightweight while allowing current in-memory app state and queue logic to stay inside the React/controller layer.

## Web Media Session and Screen Wake Lock

`react-native-track-player`'s web runtime does not touch `navigator.mediaSession`, and `expo-keep-awake`'s web build keeps one wake lock per tag without asking again after the page was hidden. The app covers both itself, as web-only siblings behind a no-op native API:

- `src/app/components/media-session/` (`use-media-session.web.ts`, model in `model.ts`): called from `useSavedTrackPlayback`. It sets the title, the app artwork (relative icon paths, so they follow the base path), the playback state and the scrubber position (reported on a change of item, speed, length or play state, and on a jump, not every progress tick). Its play, pause, next and previous actions go through `dispatchSavedTrackPlaybackRemoteCommand`, the same bridge native remote events use, so the lock screen, notification shade and media keys drive the active controller.
- `src/app/components/wake-lock/` (`wake-lock-coordinator.ts`, `use-screen-wake-lock.web.ts`): one Screen Wake Lock shared by every holder (a playing track; the sheet music viewer and lyrics reading mode through `use-best-effort-keep-awake.web.ts`). It asks again when the page becomes visible, since the browser drops the lock when the page is hidden, and treats a refusal as nothing to do. Native keeps using `expo-keep-awake` for the viewers and needs nothing for playback.

Scenarios: `media-session` and `screen-wake-lock` in `tools/browser-session/`.

## Authenticated Drive Playback Flow

1. `createSavedTrackPlaybackRequest` builds a track payload with Drive media URL and `Authorization: Bearer ...` headers.
2. Runtime commands reset TrackPlayer, add the requested track, seek to range start, and optionally play.
3. On web, header-bearing requests are fetched first and rewritten to blob URLs before TrackPlayer consumes them.

## Waveform Peaks

The waveform draws the item's own audio, never a synthetic shape (design Decision 4). Modules:

- `@org/audio-library-models` `waveform-peaks.ts`: the framework-agnostic model. One byte per bucket, one bucket per millisecond up to 120,000 (`getPeakBucketCount`), `computeWaveformPeaks` from PCM, serialization, and `resolveWaveformBars` to slice an item's range into display bars.
- `library/playback/waveform-peaks/`: `peak-registry.ts` (in-memory view per Drive file, shared analyses), `peak-cache.ts` (Drive-version keyed, size-budgeted LRU), `peak-store.web.ts` (IndexedDB) and `peak-store.ts` (AsyncStorage), `peak-extractor.web.ts` (`decodeAudioData`) and `peak-extractor.ts` (native: none yet), `peak-extraction-service.ts`, and `use-waveform-peaks.ts`.
- Flow on web: `saved-track-web-download.ts` announces each finished download (`saved-track-download-events.ts`); the service decodes those bytes once, publishes the peaks to the registry, and persists them. `PlaybackWaveform` calls `useWaveformPeaks(source)` and draws the flat placeholder band until peaks exist, so a file shows real peaks after its first play and on later visits.
- Not yet covered: native extraction, and files that have never been played (tasks 8.41, 8.43).

## Playback Shaping (Speed and Pitch)

Speed and pitch are two independent axes (design Decision 6 of `nocturne-visual-system-and-playback-shaping`). The engine lives in `library/playback/shaping/` and is reached through `getPlaybackShapingEngine()`; callers clamp to the product ranges before calling it.

| Axis                             | Web                                                              | iOS                                                                                       | Android                                      |
| -------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| Speed (always pitch-preserving)  | element `playbackRate`; browsers keep pitch via `preservesPitch` | `setRate`; tracks carry the `Music` pitch algorithm (`pitch-preserving-track-options.ts`) | `setRate` (ExoPlayer speed, pitch stays 1.0) |
| Semitone pitch (tempo unchanged) | SoundTouch AudioWorklet (`@soundtouchjs/audio-worklet`)          | **not implemented**                                                                       | **not implemented**                          |

- `playback-shaping-engine.ts`: `setSpeed(SpeedTransform)` / `setSpeedMultiplier`, `setPitchSemitones`, `getState`, `reset`. `SpeedTransform` is `multiplier | tempoMap`; only `multiplier` is implemented and `tempoMap` rejects with `UnsupportedSpeedTransformError`.
- `canShapePitch` is defined in one place (`playback-shaping-capabilities.ts`, with the reasons). Where it is false, `setPitchSemitones` returns `{ applied: false }`, changes no state, and never approximates pitch through the rate (that would change tempo). The shaping UI shows an inert pitch control with `PITCH_UNAVAILABLE_REASON` instead. Native pitch is deliberately deferred (tasks 8.51); it needs new native modules because iOS plays through `AVPlayer` (via `SwiftAudioEx`) and `react-native-track-player` exposes no pitch on Android.
- Web pitch graph (`web-pitch-shifter-core.ts`, wired in `web-pitch-shifter.web.ts`): media element → `createMediaElementSource` → a direct (dry) path and a SoundTouch (wet) path → destination, built on the first non-zero pitch. At 0 st the audio crossfades (10 ms time constant) to the dry path and the pitch node is disconnected, so speed-only playback after touching pitch runs no extra DSP. Changing the pitch value makes SoundTouch reset its buffers, which leaves a gap of about 3 ms per change; it is inherent to the processor and is not hidden. The element keeps tempo (`playbackRate` with `preservesPitch`), and its volume and mute still apply upstream, so the volume slider needs no extra gain node. Pitch changes are applied in call order.
- The processor script ships as a Metro asset, `assets/audio/soundtouch-processor.worklet` (extension registered in `metro.config.js`), because the worklet scope loads it by URL. It is fetched and re-served as a `text/javascript` blob (`addModule` rejects other MIME types). A spec keeps it identical to the installed package's file; re-copy `.dist/soundtouch-processor.js` after upgrading the package.
- Measured on web (2026-10-02, preview at 375 × 812, audio routed to an analyser): +3 st read 525 Hz (target 523.3), −5 st 329.1 Hz (329.6), 0 st 441 Hz (440), and +3 st at 0.7× speed still 525 Hz; graph build 55 ms; SoundTouch costs about 0.1% of a core on a 5-minute track in a Node benchmark.
- Pacing and redundant writes (`playback-shaping-session.ts`, `coalesced-runner.ts`): the displayed value follows the finger at once, but the player is only sent changed values, one run at a time, at most once per 120 ms, with the newest value always last; loads rewrite both values. Every rate or pitch change makes a player re-synchronize its audio (AVPlayer rewrites `rate` on each call, ExoPlayer reconfigures its speed processor, the browser re-initializes its time-stretch), so an unpaced slider drag (about 60 changes a second) is heard as stutter and jumps in speed. A pitch tap no longer rewrites the rate and a speed change no longer rewrites the pitch.
- `reset()` on the player between items (`loadIntoPlayer` resets and re-adds the track) may drop the native rate; the session wiring (task 5.3) must re-apply the active shaping after each load.

## Recording Overlay (Web)

A recording plays together with its track without changing how the track plays (design Decision 5 of `rehearsal-recording`). The track keeps going through the player above; the recording is a second voice that follows it. Native has no overlay or recording yet (`native-playback-follow-ups`).

- **Transport:** `recording-transport.web.ts` wraps the player's media element (`globalThis.rntp.getMediaElement()`) as a `Transport` (`getPositionMs`, `isPlaying`, and `play`, `pause`, `seek` events); `createLoopAwareTransport` adds the loop wrap. `recording-transport.ts` returns `null` on native.
- **Voice and sync:** `recording-overlay.web.ts` creates one shared `AudioContext` and plays the recording's WAV through it a window at a time (`createWavWindowReader`, `createWindowedVoice`) into a gain node. `createSyncController` (in `@org/audio-mixing`) looks up the recording position for the track position in the recording's timeline, starts the voice on play, stops it on pause, and restarts it on a seek or a loop wrap; every 250 ms it reschedules the voice when it has drifted by more than about 20 ms.
- **Host:** `recording-overlay-host.tsx` follows the active playback item. A recording item starts one overlay; playing anything else, or another recording, ends it and gives the track its full volume back. It waits for the track to load so it attaches to the element that is playing.
- **Balance and latency:** `recording-mix-store.ts` holds the live balance, which `recording-overlay-host.tsx` turns into the recording's gain and the track's volume (`setTrackGain`); `recording-sync-store.ts` and `recording-sync-model.ts` hold the latency nudge, which `recording-device-latency.ts` can save per output device (`output-device-key.web.ts`); `click-calibration-*.ts` measures the real round trip.
- **Shaping:** the track is shaped (speed and pitch) as usual; the recording is never shaped. A recording item locks the shaping controls to the speed and pitch stored on the recording, so it stays aligned (`reset()` between items re-applies them like any other load).
- **Preview:** the save sheet and export dialog preview a balance through `recording-preview-host.tsx` and `recording-preview-request.ts`, using the same overlay.
- **Original audio:** an overlay or a mix needs the original track, found from the recording's own metadata (Drive file id and content version) through the normal playback cache, the offline store or Drive (`recording-original.ts`); nothing is copied per recording.
- **Mix render:** an exported mix does not use the live path. `renderMix` in `@org/audio-mixing` renders it offline in chunks from the metadata, the recording and the decoded original, with a SoundTouch stretcher so the track is at the speed and pitch it had while recording.

## Composite Tracks (Web)

A composite plays several stems (one mono track per voice) as one item with its own mix (design Decisions 1 to 14 of `composite-tracks`). It does not use the track player's media element: a Web Audio engine plays it, and the player wrapper makes the rest of the app treat it as the current player. Native has no composites yet (`native-playback-follow-ups`).

- **Item and owner:** a composite is a `PlayableItem` of kind `composite` over a synthetic audio source whose id is the composite id (`createCompositeSource` in `audio-library-models`, `isCompositeSource` by mime type). `createCompositeOwnerSources` makes it its own marker, loop and offline owner through the code that already reads `item.source`. Lyrics and sheet music are not copied: they are read from the stems (`composite-content.ts`, `composite/content/`), and an edit goes to the stem's track.
- **Prepared stems, not memory:** every stem is decoded once, mixed to mono, resampled to the audio context's rate and written to a local store as 16-bit PCM in chunks (`composite/prepared/`: `prepareStem`, `PreparedStemStore`, an IndexedDB backend). A stem is read back as a window reader (`createWavWindowReader`), so memory stays small whatever the length. The store is a cache keyed by composite, stem and the track's content version: `Clear all` in the offline files view clears it (the `Prepared composites` group), and a composite prepares again on its next play, with `Preparing stems · first time only`. Before preparing, `checkCompositeStorageFit` and a quota failure give the no-room state (`composite-room.ts`).
- **Loading:** `loadCompositeStems` (`composite/loading/`) loads every stem before play starts, so the mix never changes under the singer. A stem whose track is gone or unavailable is skipped and flagged `Stem missing`; the loader and the export share `createStemLoader` (through `buildStemLoaderDependencies`).
- **Engine:** `createCompositeEngine` (`composite/engine/`) builds the graph: one windowed voice per stem, a gain per stem, a sum, an optional SoundTouch pitch stage when the sum is shaped, the mix limiter (`createOverlayLimiter`, the same ceiling the export ends in), a master gain and the output. It owns play, pause, seek, loop wrap and the stem gains; the browser factory is `create-web-composite-engine.web.ts`. Speed and pitch are applied to the sum, not per stem, so stems cannot drift apart.
- **Player wrapper:** `composite/playback/` keeps an active-engine registry (`setActiveCompositeEngine`). `getSavedTrackPlayer()` returns `createCompositeAwarePlayer(...)`, a proxy that sends play, pause, seek, rate, volume, position and duration to the engine while one is active and to the real player otherwise, so the controller, the remote controls, the progress hooks and the loop-aware transport need no composite branch. Pitch goes through `wrapPitchShifterForComposite`. `loadIntoPlayer` has one composite branch (`load-composite-item.ts`) that resets the player first, so the previous track releases its media element and blob URLs.
- **Mix:** the session mix (`composite/mix/session-mix-store.ts`, `reduceSessionMix` and `resolveStemGains` in `@org/audio-mixing`) starts from the composite's default mix and starts over when another composite plays; the Mix panel changes it and feeds the engine's gains. Presets, mute and solo are pure functions in `composite-mix.ts`. The composite waveform is combined from the prepared stems' peaks with the gains (`composite/waveform/`).
- **Export:** `Export…` in the Mix panel renders the current mix and shaping offline with `renderComposite` in `@org/audio-mixing` (stems read through window readers, placed by offset, gained, summed in blocks, shaped as a sum by `createSoundTouchSumShaper`, then the same `createMixLimiter` as a recording's export) to a mono 16-bit WAV. `runCompositeExport` (`composite/export/`) prepares missing stems first, then delivers through `deliverExportFile`, shared with the recording export (a download or a resumable Drive upload). The export reads the mix with `peekSessionMix` and changes no live state.

## Track Lead-in (Web)

An item can carry an intro: a count, a starting note, a silence and a start point (design of `track-lead-in`). When the item starts, the app plays the intro first and the track joins on the beat. Native skips the lead-in and plays at once (`native-playback-follow-ups` 1.15).

- **Data and plan:** `ItemIntro` lives on a saved track (an adjusted track uses its parent's) and on a `NamedLoop` (`audio-library-models`). `shouldPlayIntro` and `resolvePlayableItemIntro` decide whether a start plays it: play from stopped, play from start, Previous back to the start, and a queue or playlist advance do; resume, seek, scrub, a marker jump, a loop repeat and repeat-one going round again do not. The `Play intros` setting (`choirlms.intros.playIntros`, only a stored `false` turns it off) turns every intro off. `planLeadIn` in `@org/audio-mixing` turns the intro, the speed and the pitch into beat times with accents, the tone's span and fade, the total length, and where the track starts (`trackStartMs`).
- **Sound:** `scheduleLeadInSound` (`intro/lead-in/lead-in-sound.ts`) schedules the plan on the shared playback context's clock: a rendered click per beat (`renderLeadInClick`), a near-silent looping bed until the music (so the page counts as playing audio), and the tone through a piano voice at its own level, fading out at its end.
- **One playback graph:** `playback/audio-graph` owns the page's one `AudioContext` and the media element's single route into it (source → dry → output → destination). The pitch shifter and the lead-in share it; `output` is the gate the Chromium join closes.
- **Join:** `scheduleLeadInJoin` (`lead-in-join.ts`) and `createLeadInPlayer` (`lead-in-player.ts`), decided in spike 1.1 (design Decision 3):
  - Chromium routes the element through the graph, closes the gate, starts the element early (0.3 s, or 1.5 s when the closed loop runs) at a position before the start point, and opens the gate on the beat. When the lead-in leaves 1.5 s, the closed loop (`lead-in-closed-loop.ts`, the tap worklet in `lead-in-tap.web.ts`, and `locateLeadInStartPoint` in `@org/audio-mixing`) captures the element, finds where it really is in the decoded file, and corrects an error over 10 ms with a short rate nudge while the gate is still closed.
  - WebKit keeps the element out of the graph, so a locked advance keeps playing. It reloads an element that has already played, seeks to the start point, and calls `play()` at the beat less a start-up delay.
  - A context that is not running on a visible page skips the lead-in and plays at once.
  - A hidden page (an iPhone's locked screen interrupts the context) plays the lead-in as a file instead (track-lead-in 7.3): `renderLeadInWav` renders the plan offline to a WAV, and `playLeadInInBackground` points the track's own element at it at 1×, holds the element's events from the track player with capture listeners (only `playing` passes, so the file's `ended` never ends the item), then on the file's end returns to the track's blob, seeks to the start point, restores the speed and plays. Only a track the element holds as a downloaded blob can be returned to; otherwise the lead-in is skipped.
  - A queue advance on a hidden page starts sound in the same task, so the next item's file is rendered during the next-item prefetch (`prepareBackgroundLeadIn`), and the in-place advance swaps to the item paused and plays the file first only when it is ready (`readyBackgroundLeadIn`); otherwise it plays plainly. The range-end check ignores the position while a lead-in is active.
- **Active lead-in:** `active-lead-in.ts` holds the one lead-in that is playing. A start claims the current generation (`claimLeadInStart`) and registers with it (`setActiveLeadIn` refuses a stale claim); a new load, a seek or Pause cancels it (`cancelActiveLeadIn` bumps the generation). Pause leaves the track at its start point, Play during the count acts as `Skip intro`, and the play/pause toggle treats a lead-in as playing. `playLeadInPlan` (`play-lead-in-plan.ts`) runs a plan through the lead-in player and is shared by item starts (`saved-track-playback-controller/lead-in-start.ts`) and the punch.
- **Count:** `LeadInCountPill` shows the beat, a dot per beat, the starting note while it sounds, and `Skip intro`, from `getLeadInCountModel` and `useLeadInCount` (redrawn every 40 ms). In the playback view it takes the `Restart` spot between the timeline times, and the start time reads `Bar n of m`, so nothing moves. The phone's mini-player and the wide layout's side pane show `describeLeadInCountLine` in their status line instead, and the mini-player's toggle shows the beat and skips the intro.
- **Preview:** `Preview` in the `Intro` sheet plays the last bar of the count into the music and stops 4 s in (`intro-preview.ts`, `lastBarOfLeadIn`).
- **Punch:** `planPunchLeadIn` plans a count and note that end on `In`, with the pre-roll's track audio under them (`trackStartMs` is earlier than the end of the count). `recording/punch/punch-lead-in.ts` arms the range so it plays from up to 3 s before the lead-in's start point, because Chromium starts the track early behind the gate and the punch would otherwise move it back. `Disarm` cancels only the punch's own lead-in.
- **Checks:** `tools/browser-session/track-lead-in.scenario.ts` and `punch-lead-in.scenario.ts` run in the default browser lane; `track-lead-in-timing.matrix.scenario.ts` measures click spacing and the music's entry in the generated audio in the matrix lane (`browser-matrix`, `browser-matrix-webkit` labels). Spike harnesses and results are in `openspec/changes/track-lead-in/spikes/`.

## YouTube Tracks (Web)

A YouTube track plays in YouTube's official IFrame player, never through the media element: the app never fetches, stores or caches a video's sound (YouTube's terms), so nothing here downloads. Native does not offer YouTube tracks yet (it would need a WebView player).

- **Item:** a saved source with the marker mime type `video/x-youtube`, an empty `driveFileId`, `youtubeVideoId` and the id `youtube:<videoId>` (`createYouTubeSource` in `audio-library-models`). `hasDriveFile` is false for it and for a composite, so the Drive paths (download, offline, waveform peaks, duration probing, prefetch, in-place advance) leave it. `getSourceCapabilities` says what it cannot do and why: pitch, waveform, intro, recording, composite, keep-offline and lock-screen.
- **Engine:** `createYouTubeEngine` (`library/youtube/engine/`) implements the same `CompositeEngine` interface over the player, so the player wrapper (`createCompositeAwarePlayer`) sends play, pause, seek, rate, volume and position to it with no YouTube branch; the active-engine kind is `youtube`. Rates snap to the ones the video offers. Loops wrap by polling every 250 ms (within 125 ms of the end) and on `ended`. A play that has not started 1.5 s later shows `Tap play to continue` (autoplay blocked). Errors 100, 101 and 150 make the video unavailable and refuse play; `setPitchSemitones` and stem gains do nothing.
- **Loading:** `loadYouTubeEngine` (`library/youtube/player/`) loads the IFrame API once from `https://www.youtube.com/iframe_api` (CSP `script-src`), builds the player on `www.youtube-nocookie.com` (CSP `frame-src`) inside a fixed host element, and resolves on `onReady`; an error before ready rejects with `YouTubeUnavailableError`, which the playback issue turns into the reason and a pointer to `Open in YouTube`.
- **Showing the player:** the host is one element in the page body, kept unmodified. `YouTubePlayerSlot` on the playback screen (both layouts) reserves a 16:9 area of at least 200 px. Each place that can show the video claims the player with a priority (`useYouTubeSlot`, `youtube-player-placement.ts`), and every animation frame the host is laid over the highest claim, so it glides from one to the next without pausing; with no claim it goes off screen. The engine follows visibility: it pauses when the slot or the page is hidden and holds a play until the player is shown, and starting a YouTube track opens the playback screen. The wake lock stays on while it plays, as for any track; Media Session is not told about it.
- **Small player:** `library/youtube/small-player/` keeps the video in sight when the playback screen is minimized: 200 by 200 px (356 by 200 in a wide window) in the corner of the shell, or in the Now Playing pane on a phone on its side. `useMinimizedYouTube` decides whether it is wanted, and a queue's next video stays small. Everything that opens over the shell reports itself with `useVideoSurface` or `useVideoPopover` (`components/floating-video/`; `MotionModal` and `ModalSurfaceBase` do it for every sheet, dialog and viewer), so the video moves clear of it, or waits, paused, where there is no room. Design: `openspec/changes/youtube-small-player/`.
- **Checks:** engine, loader, surface, placement, small player and slot specs run against a fake player; `tools/browser-session/youtube-tracks.scenario.ts` adds a track from a link and plays it against a stand-in IFrame API served at the real script address, and `youtube-small-player.scenario.ts` follows the small player through sheets, menus, the next video and three window sizes.

## Slow Connections (Web)

Web playback cannot stream an authenticated Drive file: the media element cannot send the `Authorization` header, so the web patch downloads the **whole file** (`GET …/files/<id>?alt=media`) into a blob before TrackPlayer gets it. Playback therefore starts only when the download finishes, and that takes as long as the connection needs. Measured on 2026-09-30 on a connection the browser reported as `3g` (1.3 Mbps, 350 ms RTT): a 3:08 MP3 took **92.7 s** to download. Native streams directly and has no download step.

What the app shows (task 8.33 of `nocturne-visual-system-and-playback-shaping`):

- The tapped item becomes the active item, and a started playlist or queue becomes the active session, **before** the download begins. The mini-player, the sheet, the loading row's `Loading…` control, and the queue controls (Up Next, previous / next, repeat, shuffle, `Play next` / `Add to queue`) appear at once.
- The mini-player context line and the sheet read `Loading from Google Drive · 42%` (from `Content-Length`; no percentage when the response has none), then after 5 s `Slow connection · 42% downloaded`. The play / pause ring shows a spinner.
- While a queue item plays, the next item's bytes are fetched in the background (`useNextQueueItemPrefetch`, `saved-track-next-item-prefetch.ts`, through the shared download cache), so a queue advance is a cache hit. An iOS PWA in Low Power Mode suspends a page that is silent during a long fetch, which stopped the queue after a song or two.
- A queue advance keeps the web audio element's source through the player reset (`holdSavedTrackPlayerWebElementSource`), so the next item starts on an element that was just playing; iOS refuses a `play()` that no tap started on one that was emptied and reloaded. The track player's web `play()` only logs a refused play, so the app wraps the element's `play` (`saved-track-play-blocked.ts`) and, on a `NotAllowedError`, shows `Tap play to continue`; pressing play is a tap and clears it.
- With the screen locked an iOS page runs only while audio plays, so a queue advance that resets the player and downloads first can be suspended before it reaches `play()`. While the page is hidden, the advance instead points the playing element at the next item's cached bytes and plays, synchronously inside the same task that saw the last item end (`tryAdvanceInPlace`, `trySwapSavedTrackPlayerWebSourceInPlace`); volume, shaping and a loop's start follow. It needs the next item prefetched (above) and falls back to the normal load when it is not.
- Starting another item, playlist, or queue position during the download supersedes it: the player resets, the old download is aborted, and nothing is reported as an error. Only the loading item's own control stays disabled.
- In development builds, a download that passes 5 s logs one `console.warn` starting `[playback] Slow web media download:` with the Drive file id, elapsed time, and bytes received so far.

How to tell a slow connection from a playback bug in the browser:

- `navigator.connection` gives the browser's estimate (`effectiveType`, `downlink` in Mbps, `rtt` in ms).
- A Resource Timing entry for the `alt=media` request appears only once the response ends; its `duration` is the download time. While it is still running there is no entry at all, which is easy to misread as "no request was made".
- To exercise the loading state on a fast connection, slow every stream read in the page before pressing play, for example by wrapping `ReadableStreamDefaultReader.prototype.read` with a 300 ms delay in the devtools console.
- Browser-pane screenshots can lag the DOM; read the mini-player's `Now playing: …` accessibility label or the page text to see the current state.

## Implementation Notes

- Playlist entry identity uses a TrackPlayer id strategy that includes `playlistEntryId` when present, so duplicate source tracks in a queue remain distinct.
- Duration probing includes a temporary muted play fallback for Drive tracks that delay metadata duration.
- The web patch is idempotent and symbol-guarded to avoid re-patching runtime/player methods.

## Testing and Verification

- Unit tests for interop/runtime patching and service behavior live alongside playback utilities under:
  - `packages/mobile-rehearsal-player/src/app/library/playback/utils/*.spec.ts`
- Typical validation targets:
  - `npm exec -- nx run mobile-rehearsal-player:test`
  - `npm exec -- nx run mobile-rehearsal-player:typecheck`
  - `npm exec -- nx run mobile-rehearsal-player:build` (web export path)

## Debugging the Web Player

- Silence the preview with `media.volume = 0`. Setting `media.muted = true` makes Chrome pause the element as background media, which shows up as `Paused` while the position keeps advancing. The media element is not in the DOM, so patch `HTMLMediaElement.prototype.play` to set the volume.
- To trace a start, wrap `HTMLMediaElement.play` / `pause` / `load`, `URL.createObjectURL` / `revokeObjectURL`, `Storage.prototype.setItem` and `console.error`, and log a timeline relative to the click. A plain start makes one `play()` call; the web TrackPlayer's `add` ends in `goToIndex` → `play`, so a start while the player was already running also shows the app's explicit `play()` as a second, no-op call.
- Expect a few `net::ERR_FILE_NOT_FOUND` blob requests next to `206` ones around a track change (the previous source's last range request); the Drive `400` errors seen while browsing are metadata calls that ask for `durationMillis`, not playback.
- Recording in the preview pane: the pane blocks the microphone, so inject a fake one before the page asks (an `AudioContext` oscillator into `createMediaStreamDestination`, returned from a patched `navigator.mediaDevices.getUserMedia`). The pane also reports the page hidden about every two seconds, which stops a take as in the background (`hidden`, shown as `too short` under a second), and throttles timers to one second; override `document.visibilityState` and stop `visibilitychange` in capture to test a take, and expect starts and stops to be up to a second late there.
- Playback on web can start through `TrackPlayer.add(...)` as well as `load`, so check which one the repro calls before patching. `window.rntp.load(...)` and `window.rntp.getMediaElement()` reach the Shaka-backed player.
- Failure signatures:
  - `HEAD https://www.googleapis.com/drive/v3/files/...alt=media...` with `403`: the browser reached the raw Drive URL without the auth headers.
  - `GET https://www.googleapis.com/drive/v3/files/...` blocked by ORB or media policy: the browser is streaming the raw Drive URL instead of the authenticated blob path.
  - `HEAD blob:...` with `ERR_METHOD_NOT_SUPPORTED`: Shaka or the web TrackPlayer is probing a blob URL through the normal load path.
  - No media request after the click: the patch is not installed, `setupPlayer` has not run, or the controller never reached the web runtime. Rule out a slow download first (see "Slow Connections (Web)").
- The `web-runtime-debugging` skill has the general loop and the scripted-pointer notes.

## When To Update This Doc

Update this document whenever any of the following changes:

- playback runtime selection or platform guards
- TrackPlayer initialization/options/capability behavior
- web blob patch mechanics or cleanup behavior
- background remote-event command bridge shape
- dependency strategy for TrackPlayer web runtime, including `shaka-player`
- the recording overlay path (the transport, the voice, the sync controller, or how the track's volume and shaping are shared with it)
- the composite path (the engine graph, the player wrapper, prepared stems and their store, the stem loader, or the mix export)
- the lead-in path (the plan, the lead-in sound, the shared playback graph, the Chromium or WebKit join, the active lead-in, or the item starts that play an intro)

## Debugging audio on a phone

Settings > Debug log records a timestamped log of what the app does with audio, for problems that only show on a phone with Bluetooth earbuds (see `openspec/changes/clear-playback-while-listening/`). Off by default; the switch and the log are kept across launches. The web downloads or copies the log; the native app shares it through the system share sheet or copies it, cut to the newest events that fit (`debug-log-share.ts`, `debug-log-native-share.ts`, `fitDebugLogDump`).

- **What is written:** the audio session type with the reason it changed (`components/audio-session/audio-session-arbiter.ts`), the microphone's life and the settings its track opened with (`library/pitch/pcm-source.web.ts`), loads and which player each track is on, every hand-over between the media element and the engine with the rule's inputs, preparing and its duration, fallbacks (`library/playback/listening-engine/`), the media element's events, the page's visibility and lifecycle, device changes, and a once-a-second sample of the audio state that is written only when it changes (`audio-debug-log.ts`). Outside audio: the Google sign-in's status, write access and steps (`auth/google-drive/utils/drive-auth-debug-log.ts`, also in the header as `drive`), Drive folder and search loads (`library/drive/utils/drive-list-debug-log.ts`), adding Drive files to the library (`library/saved-rehearsal-library/drive-import-debug-log.ts`) and keeping files offline (`library/offline/save-queue/save-queue-debug-log.ts`).
- **Adding to it:** call `logDebug(area, event, data)` from `components/debug-log/debug-log-instance.ts` (free while recording is off), register header facts with `registerDebugLogHeader` and sampled state with `registerDebugLogSampler`. Name items with `debugLogId`; strings are scrubbed of addresses, emails and long identifiers, and `withoutNames` cuts an item's name out of a message the app wrote around it.
- **Marks:** `Sound is thin`, `Sound is clear` and `Mark` in the bar while recording put what a person hears on the same timeline.
- **The Sound check** (Settings > Microphone) plays a test sound through each audio path and sets the audio session type by hand, to separate causes.
