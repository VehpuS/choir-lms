## 1. Spikes (decide before building)

Web is the build and verification target. Native work is in `native-playback-follow-ups` 1.15; nothing here builds toward it.

- [ ] 1.1 Lead-in join on web (design Decision 3): schedule clicks in the shared `AudioContext` and start the media element on the last beat. Measure the error against a recorded loopback on Chrome, Safari and Firefox, at 1×, 0.7× and 1.3×, with the track cached and not cached. Also check a playlist advance into an item with an intro on a locked iPhone. Decide between scheduled `play()` and the muted early start.
- [ ] 1.2 Online lookup reachability (Decision 8): check CORS and terms for GetSongBPM, Deezer and AcoustID from the GitHub Pages origin; check the match rate on a sample of the choir's real track names and tags (the list is in `sample-tracks.md`). Decide whether the web build needs a proxy or the online source waits for native. **Partial result (2026-12-12, from the docs and the app's CSP; the hosts could not be reached from the cloud session, so the live check is a script, `spike/track-lead-in/lookup-check.mjs`):** Deezer sends no CORS headers and its docs point to their JS SDK or JSONP; the web app's CSP (`script-src 'self' blob: 'wasm-unsafe-eval'`) blocks JSONP, so Deezer needs a proxy on web. GetSongBPM needs a free key and a visible backlink to GetSongBPM.com (accounts without it can be suspended); its docs say nothing about CORS. AcoustID needs a registered app key, allows 3 requests per second, is free for non-commercial use only, and from 1 January 2027 needs a per-user key as well; it offers JSONP, which the CSP blocks, and does not document CORS. `connect-src` already allows any https host, so a host that does send CORS headers works with no CSP change. The query clean-up (`spike/track-lead-in/lookup-queries.mjs`) turns 13 of the 17 sample files into a usable title from the file name or its folder; the other 4 need the parent folder. **Still to do:** run `node spike/track-lead-in/lookup-check.mjs` from a normal network (optionally with `GETSONGBPM_API_KEY`) to record the real CORS headers and match rates, then decide proxy or native-only.
- [x] 1.3 Local analysis (Decision 5): run one or two MIT-licensed beat trackers over 10–20 of the choir's real tracks (recordings with drums, piano-only parts, a cappella; the 17 chosen tracks and where they are in Drive are in `sample-tracks.md`). Record tempo accuracy, octave errors and phase error, and pick a library, or decide analysis is phase-only once a tempo is known. **Result (2026-12-12, first 30 s of each of the 17 tracks, throwaway harness in `spike/track-lead-in/beat-tracker` on branch `spike/track-lead-in`):** Reference tempos came from the choir's own MIDI and MuseScore files for 7 tracks (Radio/Video V7 at 139 for five of them, Snow at 105, When I'm Sixty Four at 136 dotted quarters in 12/8). `realtime-bpm-analyzer` 6.3.1 with its default tempogram engine was within 0.5 BPM on all 7, with no octave errors, about 140 ms per track in Node. The same library's `peaks` engine was wrong on 3 of 7 (2:3, 3:4 and 4:5 errors) and about 2% off on 2 more, `web-audio-beat-detector` 8.2.39 was wrong on 3 of 7 and found no beats on 1, and `music-tempo` 1.0.3 was wrong on 2 of 7 (4:3 errors on the recorded voices). Gloryhammer (two different recordings) read 139.8 on both with the tempogram. Caravan read 177 with a `half` candidate at 90, which is the ×2 case the candidate list must show. The tempogram's confidence was 0.20 on the three tracks with no clear pulse (Loser, Baby; The Cave; one Radio Video take) and 0.6 to 0.95 elsewhere, so it is a usable signal for when to ask for taps. Phase: with the tempo known, an onset comb search put the first beat within 13 ms of the first onset on 4 of 7 and within 70 ms on 6 of 7; Radio/Video V7 was off by about 200 ms because the voices enter on an off-beat, so the trim suggestion needs the user to confirm by ear. **Decision for design (Decision 5):** use `realtime-bpm-analyzer` (tempogram engine) for tempo, our own onset comb for phase given the chosen tempo, and treat confidence under 0.5 as no suggestion. Its license is Apache-2.0 since version 6 (not MIT), which is permissive and fine to ship.
- [x] 1.4 Review a mock of the `Intro` sheet with the user: lead-in, tempo candidates and their sources, tap pad, tone, trim waveform and preview, attribution, and the punch pre-roll's new options. Record the approved layout in the design before UI tasks. **Result (2026-12-12):** the user approved the mock as shown; the layout is design Decision 10. Labels: `Starting note`, `Start point`, `Silence`.

## 2. Models and pure logic

- [x] 2.1 `ItemIntro` type, parser and normalisation in `audio-library-models` (ranges and clamps from the spec), on saved tracks, adjusted tracks (inheriting the parent's) and `NamedLoop`. Library bundle field and upgrade step. Specs, including malformed input. Result: `normalizeItemIntro` reads each part on its own and drops what it cannot read; `resolveTrackIntro` gives an adjusted track its parent's intro. Stored and bundled on tracks and loops, kept when a track is saved again, and filled on import only where a track has none. No upgrade step was needed: the field is optional, so the bundle stays format version 1, as it did for markers. The tone gained `levelDb` for the approved level slider (Decision 10).
- [x] 2.2 `planLeadIn` in `audio-mixing` (Decision 4): beat times, accents, pickups, tone span and fade, trim, speed and pitch, and `availableMs` for punch. Specs for each scenario in the spec. Result: `planLeadIn` returns the beats (time, bar, beat in bar, accent), the tone (transposed and kept on the piano, with its fade), the total length, and where and from what point the track starts. A count in beats is numbered so its last beat falls just before the music. 17 specs cover the spec's scenarios plus a count with no tempo, a tone alone, and punch at a slowed speed.
- [ ] 2.3 Tap tempo model: median of the last taps, reset after a pause, and phase from taps made while the track plays. Specs.
- [ ] 2.4 Tempo candidates and cross-check: confidence rule, ×2/÷2 equivalence, ordering. Specs.
- [ ] 2.5 File tempo: first tempo and time signature from MIDI (`midi-notation`) and MusicXML (`<sound tempo>`, `<time>`). Specs with fixtures.
- [ ] 2.6 Starting tone suggestion: the first sounding note of the preferred part from `score-notes` and `part-preferences`, with a fallback to the top part. Specs.

## 3. Playback

- [ ] 3.1 Web Audio lead-in renderer in the app (clicks, near-silent buffer, tone through the piano voices) driven by the plan, with the media-element join decided in 1.1.
- [ ] 3.2 Hook the intro into item starts (Decision 2): play from stopped, play from start, queue and playlist advance including the in-place advance; not on resume, seek, scrub, marker jump or loop repeat. `Skip` during the lead-in. Specs for the trigger rules.
- [ ] 3.3 Visual count beside the transport, reusing the punch strip's countdown presentation in beats.
- [ ] 3.4 `Play intros` setting (on by default) in Settings.

## 4. Intro sheet

- [ ] 4.1 The `Intro` sheet from the approved mock: lead-in options, tone options, save and remove. Opened from the item's actions and the playback view.
- [ ] 4.2 Tempo section: typed BPM with ±1 and ×2/÷2, the tap pad, candidates with their sources and confidence, and the meter and pickup.
- [ ] 4.3 Trim: generalise `punch-waveform.tsx` to one handle, add nudges, `Align to first beat` and the preview of the last bar into the music.
- [ ] 4.4 Local analysis in a worker over the first 30 s after the start point, with progress and cancel.
- [ ] 4.5 Online lookup (if 1.2 allows): tags, then the cleaned-up file name, the match list, GetSongBPM then Deezer, optional `Identify from audio` with AcoustID, attribution, and the failure state.

## 5. Punch-in

- [ ] 5.1 Count-in and starting tone options in the punch pre-roll, using the track's intro tempo and tone when set.
- [ ] 5.2 Synthesize the missing lead-in when `In` is closer to the start than the pre-roll, through `planLeadIn` with `availableMs`. Extend the punch machine specs.

## 6. Verification

- [ ] 6.1 Browser scenarios: intro on a track (count, tone, trim), intro on a loop, resume without the intro, playlist advance with an intro, `Play intros` off, shaping applied, tap tempo, and a punch near the start. Add a mock server for the lookup hosts if 4.5 is built. Check the click timing in the generated audio, as the audio quality checks do.
- [ ] 6.2 Manual check on an iPhone and on desktop Safari and Chrome with real choir tracks: the count lands on the music, the lock screen keeps playing through a playlist advance, and the tone is in tune at a pitch shift.
- [ ] 6.3 Update `docs/mobile-cross-platform-audio-playback.md` with the lead-in path, and the README and CLAUDE.md workspace notes if a package gains a new area.

## Follow-ups

- Query clean-up: fall back to the folder, then the parent folder, and skip generic folder names (`Semester 2`, `Previews`, the choir's own name).
- Query clean-up: strip the user's own name from file names (`Moshe Radio Video` keeps the name today).
- Deezer `track.bpm` is often 0 or off by ×2; if Deezer ships, treat its value like any online value (never confident alone).
