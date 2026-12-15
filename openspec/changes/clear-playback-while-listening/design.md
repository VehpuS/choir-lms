## Context

### Environment of the reports

- iPhone 17 Pro on iOS 26.6.2 with Soundcore P40i Bluetooth earbuds, the app added to the home screen (the web app as a standalone app, not a Safari tab).
- Chrome on a Mac was not reported as affected; the maintainer tests on Chrome (Mac) and the iPhone only.
- Unreproducible in CI: Chromium has no Bluetooth route and no iOS audio session. The browser scenarios check what the page asks for, never what iOS does.

### Symptom

1. A track (or queue) plays through Bluetooth earbuds with a microphone open (pitch detection on, or recording).
2. Playback starts clear, and after about one to two seconds changes, suddenly, to a thin, low-quality sound.
3. The next song in a queue starts clear again and degrades again after the same delay. Pausing and resuming does the same.
4. It happens with no sound made into the microphone.
5. It does not happen with the iPhone's speaker, and not with a track or the piano alone.
6. A screen recording made while it happened sounded normal.

### Tried in the web app (all on the maintainer's iPhone, none avoided it)

| Idea                                                                     | Release                       | Result                                                                 |
| ------------------------------------------------------------------------ | ----------------------------- | ---------------------------------------------------------------------- |
| The browser's own session (`auto`)                                       | before the audio-session work | already degraded                                                       |
| `playback` session while the piano is open                               | piano first-sound fix         | broke the microphone ("No microphone found")                           |
| `play-and-record` while a microphone is open                             | `piano-first-sound-on-launch` | microphone works; degradation still there                              |
| Choose the iPhone's own microphone (`deviceId` as an `ideal` constraint) | `microphone-choice`           | degradation still there; which input really opened was never read back |
| "Sound while listening" = Automatic                                      | `microphone-choice`           | no difference                                                          |
| "Sound while listening" = Playback once the microphone is on             | `microphone-choice`           | no help; whether the microphone kept hearing was not reported          |

## Findings

### 1. What Safari does when a page captures (WebKit source, `main`, read 2026-11-15)

`Source/WebCore/platform/audio/cocoa/MediaSessionManagerCocoa.mm`, `updateSessionState()`:

- If the page set an audio session type, that becomes the category. Otherwise, with any active audio capture, the category is play-and-record with mode `VideoChat`.
- After that, **any** play-and-record category with the default mode is changed to `VideoChat`. So `navigator.audioSession.type = 'play-and-record'` and `'auto'` end in the same place while capturing.
- `Source/WebCore/Modules/audiosession/DOMAudioSession.cpp` maps the page's type to a category only (`playback` to media playback, `play-and-record` to play-and-record). There is no way to pass a mode or an option.

`Source/WebCore/platform/audio/ios/AudioSessionIOS.mm`, `setCategory()`, for play-and-record:

```objc
options |= AVAudioSessionCategoryOptionAllowBluetooth
         | AVAudioSessionCategoryOptionAllowBluetoothA2DP
         | AVAudioSessionCategoryOptionAllowAirPlay;
// plus AVAudioSessionCategoryOptionDefaultToSpeaker unless the receiver is preferred
```

`AllowBluetooth` is the hands-free (HFP) option. It is always set, with a FIXME only about its deprecated name. Every other category gets no options. `Source/WebCore/platform/mediastream/ios/AVAudioSessionCaptureDeviceManager.mm` turns a chosen `deviceId` into `setPreferredInput:` on the shared session.

What this explains:

- **Why the settings did nothing.** `auto` and `play-and-record` produce the same session (play-and-record, video chat, HFP allowed). `playback` has no input at all. The session type is therefore not the lever; it does not follow that the page has no lever (Findings 4).
- **Why Bluetooth only.** With HFP allowed and an input open, iOS routes a headset through the hands-free profile, which carries input and output together as mono narrowband audio. The speaker has no such profile. A screen recording taps the audio before the route.
- **Not explained by the source:** the one to two clear seconds after each start. The likely reason is that the session or route is re-applied when an element starts and the hands-free link takes that long to come up, with A2DP carrying the sound meanwhile. This is a guess, and it matters: a per-start reset points at the media element's start as the trigger (Findings 4).

A search result describes an open WebKit bug (311451: output degraded and mono after `getUserMedia` on iOS, `echoCancellation: false` not helping, still present in iOS 26.4). The bug tracker was not reachable from the exploration session, so this is unverified; task 5.2 checks it.

### 2. Native apps (kept for later)

Native recording apps avoid the hands-free route with a play-and-record session that allows only the A2DP Bluetooth option. That path, with the libraries that fit this repo, is recorded in `native-playback-follow-ups` 1.12(g) and is not part of this change: native parity comes after the web app is stable (maintainer, 2026-11-15).

### 3. A browser DAW does it

The maintainer retested Soundtrap in a browser tab on the phone, with the same earbuds: it plays while recording without the thin sound (mono material, so stereo was not judged). Soundtrap runs on the same WebKit with the same fixed session, so the session does not force the thin sound by itself. A browser DAW plays through Web Audio; this app plays single tracks through a media element.

### 4. Device results (maintainer, 2026-11-15)

iPhone 17 Pro, the maintainer's regular Bluetooth earbuds, pitch detection on. The microphone was set up the same way in every case (its own context, its silent output, the soft input request, the page's `play-and-record` type).

| Playback                                                                                         | Result                        |
| ------------------------------------------------------------------------------------------------ | ----------------------------- |
| Single track, media element on the browser's output                                              | thin after one to two seconds |
| Single track, media element routed through an `AudioContext` (after a pitch shift and back to 0) | still thin                    |
| The same single track with pitch detection off                                                   | clear                         |
| Composite track, Web Audio engine, no media element; also with its pitch changed                 | clear                         |

**A playing media element is the trigger while a microphone is open, whatever its sound then passes through. Playback from Web Audio alone is not affected.** The capture arrangement, the input choice and the session type are not the cause.

Seen on the way: the composite did not keep playing when the app went to the background (Decision 5, task 1.1).

### 5. Second device round (maintainer, 2026-11-17, the branch deployed to Pages)

iPhone 17 Pro, iOS 26.6.2, Soundcore P40i, home-screen web app:

- With pitch detection on and a track playing, the sound is **still thin**.
- After pitch detection is turned off, the thin sound **stays**, also across pause and resume.
- A composite still stops when the app is left (the engine does not play in the background; Decision 5, follow-up F1).

This breaks the premise of Decision 1 (that Web Audio playback stays clear while a microphone is open) for a single track on the engine, although the composite was clear in the first round. The app does not show which player has the track, so it is not known whether the track was on the engine in this round, or whether a hand-over fell back to the media element.

What WebKit's source (read 2026-11-15) adds: `MediaSessionManagerCocoa::updateSessionState` keeps the session in play-and-record with the chat mode after the capture has ended, while something audible plays (`isPlayingAudio && category() == PlayAndRecord`), and `navigator.audioSession.type = 'auto'` does not release it; an explicit `playback` does (`categoryOverride`). By that source a pause makes the session leave play-and-record, so it does not explain a thin sound that survives pause and resume.

Candidate causes, none shown yet: (a) the sticky play-and-record above; (b) the app's audio context, or the audio prepared in it, runs at a narrowband rate because it was created or prepared while the headset was in its hands-free mode (prepared audio is stored at the context's rate); (c) the OS keeps the headset in hands-free after the capture stops; (d) the track was not on the engine at all. The Sound check (`library/pitch/sound-check/`, Settings > Microphone, experimental) plays a test sound through each path, opens the microphone and sets the session type independently, and reads out the session type, the capture rate and the contexts' rates, so a few minutes on the phone separate these.

### 6. Third device round, with the Sound check (maintainer, 2026-11-18)

- **No combination** of test sound, microphone and session type avoided the call mode while the microphone was open.
- With **`Session: playback`**, the call mode starts when the microphone opens and **ends the moment it closes**. With `auto` it lingered after the microphone was off (Findings 5).

What follows:

1. The lingering was Safari keeping play-and-record's call mode after the capture, as `MediaSessionManagerCocoa` does while something audible plays. **Fixed in the arbiter:** after a capture the page rests at `playback`, not at the type it had before.
2. The call mode **while the microphone is open** cannot be avoided from the page on these earbuds. The page has no other lever than the session type, and none helped.
3. **Correction (maintainer, 2026-11-18): all three test sounds, the media element one included, were not audibly different with the microphone on.** So the test sounds do not reproduce the thin sound at all, and the earlier reading of this point (that Web Audio stays clear and only the media element goes thin) does not follow from them. What is known: a real track played with pitch detection on is thin, and a test sound played through a media element in the Sound check with the microphone on is not. Real tracks play through `react-native-track-player`'s web player, which attaches a `shaka-player` to its own `audio` element (`lib/web/TrackPlayer/Player.js`), and the app sets Media Session metadata for them; the test sound is a plain element playing a PCM WAV. Any of those differences could matter, and the data cannot tell them apart yet.

   So Decision 1 (the engine while a microphone is open) is **neither confirmed nor refuted**: the first-round composite result was mono material, and the real single track on the engine in round 2 was thin, though it is not known that it was on the engine.

   The Sound check therefore reads out which player has the track, what the rule sees and why a track stayed on the media element, and has a test switch that keeps tracks on the media element while listening, so one real track can be compared on both players in one session (task 2.8d).

### 7. First debug log from the phone (maintainer, 2026-12-14)

The file came from an iPhone (iOS Safari 27.2 build, the home-screen app) in which playback stuck in `Preparing for listening` with pitch detection on, and the app then restarted. Two sessions: the first from 18:10, the second from the restart at 18:14.

1. **The stuck preparing and the restart were caused by the debug log, not by the audio.** 212,771 events were written while the buffer holds 3000, and the 750 `sample` events that remain fall inside 46 ms. The sampler started its next timer from inside its own callback on a scope whose timer was an interval, so the number of timers doubled every second. The second session shows the same thing from its start: 13 heartbeat writes (one per ten ticks) in six seconds is about 130 ticks, which is 1 + 2 + 4 + 8 + 16 + 32 + 64. The main thread was starved, the preparing could not finish, and the system closed the page. Recording was stored on, so it started again after the restart. Fixed: one interval for the whole recording, a limit of 300 events a second in the log (the rest counted and dropped, with one `rate-limited` line), and a spec on the real browser timers (`in-app-debug-log` design Decision 8).
2. **The engine's audio context was running at 16,000 Hz.** The sample reads `engineContext: { state: running, sampleRate: 16000 }` with `sessionType: play-and-record` and the microphone open: an iPhone gives a new `AudioContext` the sample rate of its output when it is created, and with the earbuds in their hands-free mode that is 16 kHz. Everything such a context plays is limited to 8 kHz, which is the thin sound, for as long as the context lives, and prepared audio is stored at the context's rate and was reused whatever the rate. This is a likely reason the real track on the engine was thin in round 2 although the Sound check's test sounds (contexts created before the microphone opened) were clear. Fixed: the engine, the playback graph and the piano create their contexts at 48 kHz explicitly (`create-playback-audio-context.ts`), and prepared audio is asked for by rate, so a 16 kHz copy is prepared again.
3. What the log could not show: the events before the flood were dropped, so the session type changes, the microphone's opening and the hand-over decisions of that run are lost. The retained state says `player: media-element`, `isCapturing: true`, `rule.isMicrophoneOpen: true`, and the element with no source (`readyState 0`, `networkState 3`): a track loading onto the engine, stuck.

### 8. Second debug log from the phone (maintainer, 2026-12-14, with the fixes live)

The log (one session, 75 s, with an audio degradation heard while it ran, and no marks pressed) shows the setup right and nothing that coincides with the degradation:

- The engine's context was asked for 48 kHz while the microphone was open and **got 48 kHz** (Findings 7 is fixed). The microphone opened the iPhone's own microphone at 44.1 kHz, with the session `play-and-record` from 32.9 s. A 3:10 track was prepared for the first time in 3.6 s and loaded onto the engine at 51.6 s (`player: track`, the rule saying engine, the media element idle). No fallback, no hand-over.
- Three `devicechange` events during the microphone's opening (34.9 to 38.7 s) show the headset renegotiating its route: the default output flipped to `Speaker` for about 0.1 s and back to `soundcore P40i`, and the default input to the earbuds' microphone for about 3.7 s and back to the iPhone's. All of it finished 13 s before the track started.
- From the engine starting (51.6 s) to the last event (67.1 s) **nothing was logged**: no device change, session type change, context state change, microphone track mute or fallback; the samples at 52 s and 62 s are identical. So whatever degraded is not in what the page could see: either it is the headset's route (which the page cannot observe) or it is glitching (dropouts, stutter) that the log did not yet measure.

**Maintainer's answer (2026-12-15): the sound was thin and muffled like a phone call**, so it is the headset's hands-free link, not glitching, and he saw the mark bar. Something changed while playback was running that the page does not see.

Also in the sample: the open microphone's track settings (label, ready state, muted, sample rate) and its context's state and rate, and a check every five seconds of the device list that logs a difference as `changed-without-event`, since a headset switching to its hands-free link may change either without an event the page hears.

The log now also records the engine's transport (`engine` `change` with the state and position, `active`, `cleared`, `stem-unavailable`), audio context state changes, a timer's lateness (`page` `event-loop-lag`, over 250 ms), the engine context's clock against the wall clock every three seconds (`clock` `tick`: a context that falls behind has dropped audio), and the session type with each `audioSession` state change. Next device check: say whether the sound is thin and muffled or crackly and skipping, and mark it.

## Goals / Non-Goals

**Goals**

- In the web app, while a microphone is open, tracks sound as they do without one, on Bluetooth earbuds included. Stage 1 covers pitch detection, stage 2 recording.
- Everything else about playing a track stays as it is: the queue, loops, markers, speed and pitch, lyrics, sheet music, the lock screen, and playback without a microphone.

**Non-Goals**

- Stereo while a microphone is open. The engine's prepared audio is mono; mono and full is accepted as the first step (maintainer, 2026-11-15). Stereo is a follow-up (`tasks.md`, F2).
- Background playback from the Web Audio engine. Playback without a microphone stays on the media element, which has it.
- Recording over a composite (`composite-recording-stems` keeps its own plan; stage 2 gives it the transport it lacked).
- A native audio path, and changes to how the microphone is captured.

## Decisions

### Decision 1: Two playback strategies, chosen by one rule: is a microphone open

- **No microphone open:** the media element, as today.
- **A microphone open** (pitch detection listening, or a take being recorded): the Web Audio engine that plays composites, with the track as its only stem.

Why keep the media element at all (the maintainer's question): it is the only one of the two that keeps playing in the background and on the lock screen on a phone, it starts at once from a stream with nothing to prepare or store, it is stereo, and its speed change is the browser's own. The engine has none of those today. Moving all playback to the engine would trade a problem that exists only with a microphone open for regressions in plain listening.

Why not a third split by platform: the rule applies on every web browser, not only on iPhone and iPad. One rule means the path that fixes the iPhone is the path CI's Chromium scenarios and the maintainer's Mac exercise every day, the page never has to guess the platform or the output route, and stage 2 needs one recording transport instead of two. The cost is mono playback and a preparing wait on desktop while a microphone is open, where nothing was wrong. That cost is accepted for the single rule; F2 (stereo) removes most of it.

Alternatives considered:

- _Route the element through an audio context._ Tried on the device; still thin (Findings 4).
- _Decode the whole track into memory._ A five-minute stereo track is over 100 MB of samples on a phone; the prepared store exists to avoid this.
- _Streamed decoding (WebCodecs) into Web Audio._ No preparing wait, but a new decode and scheduling path; the engine already has seek, loop wrap and shaping.
- _All playback through the engine._ See above.
- _Only on iPhone and iPad browsers._ Smaller blast radius, but a path CI never runs for real and two recording transports.

### Decision 2: A track on the engine is still that track

Only the transport changes. The playable item, its source and its owner stay the track, so markers, loops, lyrics, sheet music, recents, the waveform (the track's own peaks) and the media session need no new branch. Concretely:

- The active-engine registry (`composite/playback/active-composite.ts`) records what the engine is playing: a composite, or a single track. `getSavedTrackPlayer()`'s wrapper already sends transport calls to an active engine; it does so for both.
- Code that today reads "an engine is active" to mean "a composite is playing" asks for the kind instead: the Mix panel and stem options stay composite-only, and `use-practice-tools.ts` keeps hiding `Recording` for a composite only.
- The engine is built with one stem, gain 1, no offset. Speed and pitch go through the engine's rate and pitch stage (`wrapPitchShifterForComposite`), so the session's shaping carries over. The limiter stays in the path with nothing to limit.
- The engine modules move no further than needed: the single-track loader lives next to the playback controller (`library/playback/listening-engine/`), and reuses `createStemLoader`, the prepared store and `createWebCompositeEngine`. Names inside `composite/` that are now shared (the registry, the wrapper) are not renamed in this change.

### Decision 3: Prepared audio for single tracks is a budgeted cache

Preparing writes the track as mono 16-bit PCM at the context's rate: about 5.8 MB a minute at 48 kHz, 29 MB for a five-minute track. Composites are few and cleared by hand; single tracks are many, so their prepared audio needs a limit.

- Key: the prepared store's key is (composite id, stem id, content version). Single tracks use a reserved owner id (`track:<track id>`) and one stem id (`prepared-owner.ts`), so the same store, backend and reader serve them, and a changed Drive version prepares again. Each stored stem records when it was last prepared or played. The cleanup that removes prepared stems of deleted composites skips these owners.
- Size is a fixed function of length, not of the file: 2 bytes a sample, one channel, at the context's rate (`prepared-stem-store.ts`). At 48 kHz that is 5.76 MB a minute. The composite in the maintainer's recording has 2:45 stems, so 15.8 MB each; a five-minute track is 28.8 MB.
- Budget: 500 MB, fixed (`listening-audio-budget.ts`), least recently played removed first, never the track that is playing. That holds about 87 minutes: 31 tracks of 2:45 or 17 of five minutes, more than a rehearsal's worth. It is a cache: a removed track costs one more preparing wait, nothing else, so the default does not need to be exact. Shown in the offline files view as its own group (`Prepared for listening`) with its size and `Clear all`, next to `Prepared composites`. A stem prepared for a composite is not shared with the single-track entry in this change (the same audio may be stored twice; noted as F3).
- No room: the existing room check (`composite-room.ts`) and no-room state; the track then stays on the media element and the app says so once, for ten seconds, in the player's status line (`May sound thin on Bluetooth · no room to prepare this track`).
- Source of the bytes: `fetchTrackBlob` (the caches, the offline store, then Drive), as composites do. Offline with no stored copy: the track stays on the media element if that can play it, with the same message.

### Decision 4: Loading and hand-over

The controller decides per load and per microphone change; one module (`listening-engine/handover.ts`) owns the switch so there is a single place that can get position and state wrong.

- **Stage 1 and recording:** recording follows the media element's clock until stage 2. Until then the rule does not apply while the Recording tool is open (the track stays on, or goes back to, the media element), and `Recording` is not offered while the engine plays a track.
- **A track loads while a microphone is open:** it loads straight onto the engine. Prepared already: it starts as a composite does. Not prepared: the player shows `Preparing for listening · first time only` with progress, then plays. The next item in the queue is prepared ahead while the current one plays.
- **A microphone opens during a track:** the element keeps playing while the track is prepared (progress in the monitor strip), then the switch happens at the element's position: engine seeks, starts, element pauses and is released. If playback was paused, the switch is silent. Until the switch the sound may be thin on an iPhone with Bluetooth; that is the state before this change, for a few seconds once per track.
- **The microphone closes during a track** (the last listener stops, or a take ends): the track goes back to the media element at the engine's position, in the same playing or paused state.
- **The app is hidden:** listening and recording already stop when the app is hidden (`app-visibility.ts`, the `hidden` stop reason), so the rule above hands the track back to the media element and playback continues in the background as today. The hand-back must start the element before the page is throttled; this is the riskiest step and is checked on the device (task 2.8).
- **Loop, speed and pitch across a switch:** the loop range, rate and semitones are applied to the incoming side before it starts.
- **A switch that fails** (decode error, storage error, the engine cannot start) leaves the track on the side it was on, playing, and reports once.

A gap of up to a few hundred milliseconds at a switch is acceptable; a restart, a position jump of more than that, or a stall is not.

### Decision 5: The engine does not play in the background; confirmed, and left as it is

Confirmed by the maintainer on the device with pitch detection off, with a screen recording (2026-11-15): a four-stem composite playing, the app sent to the home screen, the sound stops within about a second and is silent while the app is away, and playback picks up where it stopped on return. So it is how Web Audio playback behaves on the phone with no media element playing, not an effect of the microphone. The hand-back in Decision 4 is therefore needed. Background playback for composites themselves stays a follow-up (F1).

### Decision 6: Stage 2, recording over the engine's clock

Recording follows a `Transport` (`@org/audio-mixing`), today built over the media element (`recording-transport.web.ts`). A take opens the microphone, so by Decision 1 the track is on the engine for the whole take.

- **An engine transport:** `getPositionMs`, `isPlaying`, `hasEnded` and play, pause, seek and loop events from the engine's own subscription. `getRecordingTransport()` returns it whenever an engine is active for a single track.
- **Order at the start of a take:** the microphone opens, the track is handed to the engine (prepared first if needed, with the recorder's countdown held until the switch is done), then the take starts. A take never spans a hand-over: the transport is fixed from its first sample to its last.
- **Clock:** the anchor fit pairs capture times with track positions on `performance.now()` (rehearsal-recording design Decision 2). The engine's position comes from an audio context clock, mapped to `performance.now()` with the context's output timestamp, as the capture side already does. The engine exposes the position for a given context time so an anchor does not depend on when JavaScript ran.
- **Output latency:** Bluetooth output is some 150 to 300 ms late. The existing nudge, `Use for this device` and click calibration cover it; the click calibration is rechecked with the track on the engine, and the context's reported output latency is read as the starting value where the browser gives one.
- **Punch and the overlay voice:** both run against `Transport` and need no change beyond the new transport; reviewing a take has no microphone open and stays on the media element.
- **Recording over a composite** stays hidden (`composite-recording-stems`).

### Decision 7: Remove the "Sound while listening" setting; no standing notice

The setting's options cannot differ (Findings 1) and the cause is elsewhere. `audio-route-store`, the Settings control and the `AudioRoute` branches of the arbiter go; the arbiter keeps `playback` for the piano and `play-and-record` while capturing. With the fix in place there is no standing notice about Bluetooth; the only messages are the preparing state and the no-room or offline fallback of Decision 3.

## Risks / Trade-offs

- **The hand-back when the app is hidden may be too late** for the element to start. Mitigation: checked on the device early (task 2.8); fallback is to hand back on the first sign of hiding (`visibilitychange` to hidden, `pagehide`, and the app's own blur) or, failing that, to pause and say so.
- **Two paths for one track, switched mid-song.** Mitigation: one hand-over module with specs for position, state, loop and shaping, and browser scenarios for each switch.
- **Preparing wait and storage** for every track rehearsed with a microphone on. Mitigation: prepare ahead in the queue, the budget, and the existing no-room state.
- **The engine's speed and pitch sound a little different** from the element's (SoundTouch on the sum against the browser's time-stretch). Mitigation: listened for on the device at the common speeds; noted, not hidden.
- **Recording alignment moves to a different clock.** Mitigation: stage 2 is separate, with its own device check against the click calibration, and the element transport stays until stage 2 passes.
- **Mono on desktop while a microphone is open,** where nothing was wrong. Mitigation: F2.
- **CI cannot hear Bluetooth.** Scenarios assert the mechanism (no media element playing while a microphone is open; the engine's position continues across a switch; a take's audio aligns with the generated track). The device passes are the real checks, one per stage.

## Open Questions

None.
