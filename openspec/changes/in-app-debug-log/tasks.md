## 1. Core

- [x] 1.1 The buffer (`components/debug-log/debug-log-core.ts`): record, size limit, cut values, marks, sessions, subscribe, dump; specs
- [x] 1.2 Storage: the recording preference and the stored buffer (debounced, capped, restored under an earlier session id); specs with a fake storage
- [x] 1.3 The app instance and `logDebug`; header providers; the environment header (`.web` reads the browser); specs

## 2. Watchers and sharing

- [x] 2.1 Watchers installed while recording: page errors and rejections, lifecycle, device changes, the once-a-second state sample with change detection; specs with a fake scope
- [x] 2.2 Download and copy (`.web`), with the select-it fallback (the download is covered by the browser scenario; the clipboard needs a real browser tap, so copy is checked on the phone)

## 3. Interface

- [x] 3.1 Settings > Debug log: the switch, the count, `Download log`, `Copy log`, `Clear log`, and what is and is not in the log; specs
- [x] 3.2 The mark bar on every screen while recording; specs
- [x] 3.3 Browser scenario: turn recording on, mark, download, and read the file

## 4. Audio instrumentation

- [x] 4.1 The audio session arbiter: type changes with the reason, captures opening and closing
- [x] 4.2 The microphone source: opening with the track's settings, the capture context's rate, ending, muting
- [x] 4.3 The listening engine: loads, the rule's inputs at each decision, hand-overs, preparing with durations, fallbacks. Items are named by a short hash of their id (`debugLogId`), and every string is scrubbed of addresses and long identifiers, so a Drive id cannot reach the file
- [x] 4.4 Audio state: the audio contexts, the Media Session state and the media element's events, in the sample and the header
- [x] 4.5 Specs for each; a browser scenario that plays a track with pitch detection on and finds the session, microphone and hand-over events in the downloaded log in order

## 5. Use it

- [x] 5.1 README and `docs/mobile-cross-platform-audio-playback.md`
- [ ] 5.2 Maintainer, on the phone: record, play with pitch detection, mark thin and clear, download; send the file

## 6. Fixes after use

- [x] 6.1 The first log from a phone showed the log freezing the app (a sampler timer that doubled every second). One interval per recording, a rate limit in the core, and a spec on the real browser timers (design Decision 8)

## Follow-ups

- [ ] F1 The log's Drive and library events (sign-in, sync, downloads) write nothing yet; add them when a bug needs them
- [ ] F2 Native has no download or copy, so the log cannot be taken off a phone running the native app; add the share sheet with the native app
- [ ] F3 `Copy log` is checked only by hand (the browser scenario cannot tap the clipboard); add a scenario that grants clipboard permission in Chromium
