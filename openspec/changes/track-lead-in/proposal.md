## Why

Many rehearsal tracks start right away, on the first beat, with no count-in and no starting note. Singers have to come in cold, and there is nothing to breathe against. The punch-in setup already counts down before a take, but its pre-roll plays the track itself, so it cannot help at the start of a track (`getPlayFromMs` stops at 0).

## What Changes

- **Per-item intro.** A track or a loop can carry an intro that plays before the item starts from its beginning: a lead-in, an optional starting tone, and an optional trim of the item's start. A lead-in before a section is made by saving that section as a loop and giving the loop an intro.
- **Lead-in options:** silent for a number of seconds, or a count of N bars or N beats at the item's tempo, with an optional accent on the downbeat, a pickup setting (the music starts on beat k of the bar, so the count stops before it), and a visual count beside the transport.
- **Starting tone options:** a note chosen on the piano or suggested from the sheet music (the first note of the user's preferred part). The sound is a sustained organ or a piano note. It can stop at the music, keep sounding for a set number of beats with a fade, or sound only for the first beat of the count.
- **Trim:** a non-destructive start offset in milliseconds, so the music lands on the count. It is set with nudges, a draggable handle on the waveform (shared with the punch setup), or `Align to first beat` from the beat analysis.
- **Tempo for the count, from several sources, always confirmed by the user:** typed BPM; tap tempo (tapping along also sets the beat phase); the tempo in an attached MIDI or MusicXML file; local beat analysis of the audio; and, deferred until its match rate is measured, an online lookup (GetSongBPM only on web, matched from the file's tags or name; Deezer and AcoustID were ruled out in spike 1.2). Sources are checked against each other, `×2` and `÷2` corrections are offered, and the source is stored with the value.
- **Shaping:** the count follows the speed multiplier and the tone follows the pitch shift.
- **Punch-in shares the engine:** the punch pre-roll can count in clicks and sound the starting tone. When `In` is too close to the start for the pre-roll, a synthesized lead-in fills the missing time. The punch waveform handle and the countdown readout are reused for the intro.
- **Web first.** Native iOS and Android work goes to `native-playback-follow-ups` (task 1.15).

## Capabilities

### New Capabilities

- `track-lead-in`: the per-item intro (lead-in, starting tone, trim), its tempo sources, when it plays, and how the punch pre-roll uses it.

### Modified Capabilities

- None in `openspec/specs`. The punch pre-roll behaviour in the active `rehearsal-recording` change is extended through the new capability's punch requirement rather than by editing that change.

## Impact

- `audio-library-models`: the `ItemIntro` type, its parser and normalisation, and the library bundle field with an upgrade step. Tempo math (beat times, pickups, speed) lives here too.
- `audio-mixing`: the lead-in plan (pure: beat times, accents, tone span, trim, shaping) shared by playback and punch, plus a beat-phase finder over decoded audio and the tempo cross-check.
- `midi-notation` / `score-bars`: read the tempo and meter at the start of an attached MIDI or MusicXML file.
- `mobile-rehearsal-player`: the Web Audio lead-in renderer joined to the media element, the Intro sheet, tap tempo, the online lookup client, and punch pre-roll wiring.
- Network: new hosts (GetSongBPM, Deezer, optionally AcoustID) behind an explicit user action. Browser scenarios need a mock for them. A GetSongBPM key ships in the client, and its attribution link is shown where its data is used.
- Native: none in this change (see `native-playback-follow-ups` 1.15).
