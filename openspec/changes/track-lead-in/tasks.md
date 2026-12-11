## 1. Spikes (decide before building)

Web is the build and verification target. Native work is in `native-playback-follow-ups` 1.15; nothing here builds toward it.

- [ ] 1.1 Lead-in join on web (design Decision 3): schedule clicks in the shared `AudioContext` and start the media element on the last beat. Measure the error against a recorded loopback on Chrome, Safari and Firefox, at 1×, 0.7× and 1.3×, with the track cached and not cached. Also check a playlist advance into an item with an intro on a locked iPhone. Decide between scheduled `play()` and the muted early start.
- [ ] 1.2 Online lookup reachability (Decision 8): check CORS and terms for GetSongBPM, Deezer and AcoustID from the GitHub Pages origin; check the match rate on a sample of the choir's real track names and tags (the list is in `sample-tracks.md`). Decide whether the web build needs a proxy or the online source waits for native.
- [ ] 1.3 Local analysis (Decision 5): run one or two MIT-licensed beat trackers over 10–20 of the choir's real tracks (recordings with drums, piano-only parts, a cappella; the 17 chosen tracks and where they are in Drive are in `sample-tracks.md`). Record tempo accuracy, octave errors and phase error, and pick a library, or decide analysis is phase-only once a tempo is known.
- [ ] 1.4 Review a mock of the `Intro` sheet with the user: lead-in, tempo candidates and their sources, tap pad, tone, trim waveform and preview, attribution, and the punch pre-roll's new options. Record the approved layout in the design before UI tasks.

## 2. Models and pure logic

- [ ] 2.1 `ItemIntro` type, parser and normalisation in `audio-library-models` (ranges and clamps from the spec), on saved tracks, adjusted tracks (inheriting the parent's) and `NamedLoop`. Library bundle field and upgrade step. Specs, including malformed input.
- [ ] 2.2 `planLeadIn` in `audio-mixing` (Decision 4): beat times, accents, pickups, tone span and fade, trim, speed and pitch, and `availableMs` for punch. Specs for each scenario in the spec.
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
