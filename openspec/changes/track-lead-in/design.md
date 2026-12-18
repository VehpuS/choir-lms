## Context

From the exploration on 2026-12-09:

- `PlaybackShaping.tempoSource` already names `bpm` and `score` as future tempo sources (`audio-library-models/playback-shaping.ts`). The speed control keeps an inert slot for BPM entry.
- The punch-in (`audio-mixing`: `punch-range`, `punch-machine`, `punch-controller`) has a 0–10 s pre-roll and a `3… 2… 1…` countdown, but the pre-roll is the track itself, and `getPlayFromMs` clamps to 0. The punch sheet has a waveform with draggable, marker-snapping handles.
- The piano has a Web Audio engine with organ and sampled-piano voices. `score-notes` and `part-preferences` can find a part's notes and the user's preferred part. `midi-notation` reads meters, and MIDI files carry tempo.
- Loops already have `startMs`. Adjusted tracks and loops store metadata (`adjustment`, `transform`), never rendered audio.
- With the screen locked, an iOS page runs only while audio plays. Queue advances swap the source in place inside the same task (`tryAdvanceInPlace`). A gap with no audio would let the page be suspended.
- Many of the choir's rehearsal tracks are based on commercial recordings, so an online BPM lookup is a useful source. Spotify audio features are closed to new apps. GetSongBPM (free key, attribution link required) and Deezer (`track.bpm`, no key, often 0 or off by ×2) are open. AcoustID identifies a whole recording from a Chromaprint fingerprint, and browser builds exist.

## Goals / Non-Goals

**Goals:**

- A per-track and per-loop intro: lead-in, starting tone, trim. Each option is independent so every track can get what it needs.
- A count that lands exactly on the music: tempo, meter, pickup and trim together.
- Several tempo sources, cross-checked, always confirmed by the user, with the source stored.
- One lead-in engine shared by item playback and the punch pre-roll.
- Web: sample-accurate clicks, and no silent gap that a locked iOS page could be suspended in.

**Non-Goals:**

- Native iOS and Android (see `native-playback-follow-ups` 1.15).
- A lead-in in the middle of an item (on seek or resume). A section gets one by being saved as a loop.
- Tempo maps or tempo following through the track. Only the tempo at the item's start is used.
- Driving the speed control from BPM (the `bpm` tempo source). The stored tempo makes it possible later, but it is not built here.

## Decisions

### 1. The intro is metadata on the item

```ts
type ItemIntro = {
  leadIn?:
    | { kind: 'silent'; seconds: number } // 0.5–30 s
    | {
        kind: 'count';
        unit: 'bars' | 'beats';
        length: number; // 1–8 bars or 1–32 beats
        accentDownbeat: boolean;
        showVisualCount: boolean;
      };
  tempo?: {
    bpm: number;
    beatsPerBar: number;
    beatUnit: number;
    pickupBeat?: number; // the music starts on this beat (1-based)
    source: 'manual' | 'tap' | 'midi' | 'musicxml' | 'analysis' | 'online';
    onlineMatch?: {
      service: 'getsongbpm' | 'deezer';
      id: string;
      title: string;
      artist: string;
    };
  };
  tone?: {
    midi: number;
    voice: 'organ' | 'piano';
    sustain:
      | { kind: 'first-beat' }
      | { kind: 'until-music' }
      | { kind: 'into-music'; beats: number };
    levelDb: number; // −40–0 dB, default −12 (the sheet's level slider)
    source: 'piano' | 'score';
  };
  trimStartMs?: number; // tracks only; a loop uses its own startMs
};
```

It is stored on the saved track (`intro`) and on `NamedLoop` (`intro`), and carried in the library bundle with a parser. The field is optional, so the bundle keeps format version 1 and needs no upgrade step; an older app ignores it. Other ranges: tempo 20–300 BPM, 1–16 beats per bar, a pickup on beats 2 to the bar's length, and the tone on the piano's range. An adjusted track uses its parent track's intro unless it has its own. Its speed and pitch apply to the intro as usual (Decision 4). A loop does not inherit the track's intro, because the tempo and the note at its start can differ. Its sheet can copy the track's tempo as a starting point.

### 2. When the intro plays

It plays when the item starts from its beginning: Play on a stopped item, a queue or playlist advance into it, and Play from the start. It does not play on resume after a pause, a seek, a scrub, a marker jump, or a loop's repeat. Previous counts as a start, both back to the item before and back to this item's start; a marker jump into another item does not. The loop editor's preview, composites, and recordings played over their track have no intro. A `Skip` control during the lead-in starts the item at once. A global `Play intros` switch in Settings (on by default) turns every intro off without editing items. It sits in its own `Intros` category in Settings and is kept per device, not synced with the library, since whether to hear count-ins is a listener's choice on that device.

### 3. The lead-in is audio, joined to the item in Web Audio

The lead-in is rendered by a Web Audio graph (clicks as short scheduled buffers, the tone through the piano's voices) on the context the pitch shifter already uses. The media element's `play()` is scheduled for the end of the lead-in, measured against `AudioContext.currentTime` with its output latency taken into account. A silent lead-in plays a near-silent buffer, so the page counts as playing audio. Spike 1.1 must show the join is tight (within about 20 ms) and that it survives a locked iOS screen during a queue advance. If the media element cannot start that precisely, the fallback is to start it early, at the trim point minus its measured start-up latency, muted, and unmute on the beat.

**Decided after spike 1.1 (2026-12-13).** The join depends on the browser engine:

- **Chromium and other non-WebKit engines:** the element is routed through `createMediaElementSource` into the shared context when an intro first plays, and stays routed, as it does for pitch. It starts early behind a closed gain gate (the spike's strategy B), and when the lead-in is at least 1.5 s long a closed loop matches a short capture of the element against the decoded file and corrects an error over 10 ms with a rate nudge of up to ±25% for up to 0.5 s while the gate is closed (strategy C). A shorter lead-in uses B alone. The spike measured 30 of 30 starts within 12 ms at 1×, 0.7× and 1.3×.
- **WebKit (iOS and desktop Safari):** the element stays out of the graph unless pitch already routed it, because a locked iPhone interrupts the context and an element routed into it goes silent, which would stop a locked playlist advance. During the count the element's source is reloaded so its start is a fresh one, and `play()` is scheduled for the beat minus its learned start-up delay, measured on the context clock (strategy A). The user chose on 2026-12-13 to play the count at every speed here, although the simulator missed by 100 to 280 ms at 0.7× and 1.3× and on starts that were not fresh, and to treat any misses as bugs. The element is never muted with `element.muted` in WebKit (finding 10).
- **Everywhere:** one `AudioContext` serves the lead-in and the pitch shifter, since an element can be routed only once. A hidden page, or a context that is not running when the item starts, skips the lead-in and starts the item as it would without one, so a locked advance plays on.

### 4. One pure lead-in plan, shared with punch

`planLeadIn({ intro, speedMultiplier, pitchSemitones, availableMs? })` in `@org/audio-mixing` returns beat times, accents, tone start and end with its fade, the item start offset and the total length. Beat length is `60 / (bpm × speed)`. The tone's MIDI note is shifted by `pitchSemitones`. With a pickup on beat k, the count's last bar stops before beat k, so a one-bar count in 4/4 with a pickup on beat 4 clicks beats 1 to 3 and the music enters on 4. Punch calls the same function with `availableMs` (the track time before `In`). When that is shorter than the pre-roll, the plan synthesizes the missing time before the track starts. The plan gives `trackStartMs` (when the track starts, from the start of the lead-in), `trackOffsetMs` (where in the track it starts) and `trackLeadMs` (how much of the track's audio plays under the lead-in, measured at speed 1). A silence is in seconds of real time, so speed does not stretch it. A tone with no lead-in gets one beat of its own (one second when there is no tempo). A tone that carries `Into it` holds for its beats after the music enters and then fades out over 400 ms; every other tone fades over its last 80 ms. A count with no tempo plays nothing.

### 5. Tempo sources and confidence

All sources produce a candidate `{ bpm, beatsPerBar?, phaseMs?, source }`. The sheet shows the candidates and pre-fills the most confident one. Nothing is saved without the user confirming it.

- **Manual:** a number field with ±1 steppers and `×2` / `÷2`.
- **Tap tempo:** a tap pad that ignores the first tap's gap and uses the median interval of the last 4–12 taps. Tapping along while the track plays also gives the phase, so the trim can be suggested. A gap over 3 s, or over twice the usual gap, starts a new run of taps. Taps made while the track plays at another speed are scaled back to the track's own tempo.
- **MIDI / MusicXML:** the first tempo and time signature of an attached file (MusicXML's first metronome mark when it has no `<sound tempo>`). Both formats give quarter notes a minute; the candidate counts the felt beat instead, a half note in 2/2 and a dotted note in 6/8, 9/8 and 12/8.
- **Local analysis:** onset detection plus autocorrelation over the first 30 s after the trim (or the loop start), in a worker. It gives tempo and the first-beat phase. The tempo comes from `realtime-bpm-analyzer` (tempogram engine, Apache-2.0), which spike 1.3 found within 0.5 BPM on every track with a known tempo. The phase comes from an onset comb search at the chosen tempo. A confidence under 0.5 gives no suggestion and the sheet asks for taps. AGPL options such as essentia.js are excluded.
- **Online:** an explicit `Look up tempo online` action. Matching uses the file's tags (ID3, Vorbis, MP4) and then the cleaned-up file name (part labels like `Alto 2`, `bars 1–40` and the extension are removed). The user picks from the matches. GetSongBPM is tried first and Deezer second. An optional `Identify from audio` uses an AcoustID fingerprint to get the MusicBrainz recording. GetSongBPM's attribution link is shown wherever its value is.
- **Cross-check:** when online or file tempo and local analysis agree within 2% (allowing ×2 or ÷2), the value is marked confident. When they disagree, both are shown with a note that the file may be stretched, re-pitched, or a different arrangement. Online values are never confident by themselves. Independent means from different kinds of source: tap, the score (a MIDI and a MusicXML file of the same piece count once), analysis and online. A typed tempo is not a source. Candidates are listed confident first, then score file, tap, online and analysis, because analysis is the source most likely to be double or half the felt beat.

### 6. The starting tone

A note picked on the piano, or suggested from the score: the first sounding note of the user's preferred part (`part-preferences`, `score-notes`), or of the top part if no preference matches. The top part is the first sung part in score order, or the first part when nothing is sung. When several notes start together (a chord, or two voices on one staff), the top one is suggested. It uses the piano's organ or sampled-piano voice, at a level set relative to the track (a gain in the sheet, default −12 dB from full).

### 7. Trim is a start offset

`trimStartMs` moves where the track starts when its intro plays. It is clamped to 0 up to the track's duration minus 1 s, and the file is never changed. It applies only when the intro plays, so scrubbing to 0 still reaches the true start. Loops use their `startMs` instead. The sheet sets it with a waveform handle (the punch waveform with one handle), ±10 ms and ±100 ms nudges, a preview button that plays the last bar of the count into the music, and `Align to first beat` from the analysis phase.

### 8. Online lookups need a network spike

The web build is static on GitHub Pages with no backend. If GetSongBPM, Deezer or AcoustID do not send CORS headers, online lookup needs a small proxy, or it is native-only. Spike 1.2 decides this before any lookup UI is built. Keys ship in the client. Each lookup is an explicit user action, and the request sends only the title, the artist and, with `Identify from audio`, the fingerprint and duration. Browser scenarios declare these hosts and serve them from a mock.

**Result of spike 1.2 (2026-12-18):** no proxy. Checked from the deployed app in Chromium:

- **GetSongBPM** (`api.getsong.co`, moved from `api.getsongbpm.com`): readable from the browser (`Access-Control-Allow-Origin: *`) with the key in the `api_key` query parameter. A key in the `X-API-KEY` header fails the preflight. Free, commercial use included, but it needs a key registered to the site's URL and an email address, a visible link to GetSongBPM.com before the key is requested, and stays under 3,000 requests an hour for the one key every user shares.
- **AcoustID**: readable from the browser with the keys in the query, not in its headers. Free for non-commercial use only, 3 requests a second per user, and from 1 January 2027 each lookup needs the user's own AcoustID key, so `Identify from audio` would need every user to link an AcoustID account. It returns recordings, not tempos, and needs a Chromaprint fingerprint computed in the browser.
- **Deezer**: not readable from the browser (no allow-origin; its JSONP is blocked by the CSP). It found 13 of 17 sample files with approximate BPMs, and its terms want an agreement for commercial use. Left out of the web build; it can be reconsidered for native.

**Decided by the user (2026-12-18):** hold the lookup (4.5) until GetSongBPM's match rate is known. If it is built, the web version is GetSongBPM only, with the GetSongBPM credit shown wherever its tempo appears, as the mock already does. Its match rate on the sample files is measured first, with a key, by `GETSONGBPM_API_KEY=... node spike/track-lead-in/lookup-check.mjs` (pointed at `api.getsong.co`).

### 9. Punch-in benefits

- The pre-roll gains `Count in` (click, at the track tempo if one is set, otherwise tap or typed) and `Starting tone` options, using the same plan and renderer.
- A punch whose `In` is closer to the start than the pre-roll gets the missing time synthesized (Decision 4).
- The intro's countdown readout reuses the punch strip's `countdown` presentation, showing beats instead of seconds.
- The trim handle is built from `punch-waveform.tsx`, generalised to one or two handles.

### 10. The `Intro` sheet layout (approved 2026-12-12)

The user approved this layout from a mock (spike 1.4). It uses the app's existing sheet, chip, segmented-control, switch and card styles. User-facing labels are `Starting note` for the tone, `Start point` for the trim and `Silence` for a silent lead-in; the model keeps its names (`tone`, `trimStartMs`, `silent`).

- **Header:** `Cancel`, the title `Intro` with the item's name under it, and `Save`.
- **Lead-in:** a segmented control `Off` / `Silence` / `Count`. For a count, a −/+ length stepper with a `Bars` / `Beats` toggle, a line that states the result (for example "8 clicks at 139 BPM, about 3.5 s before the music"), and switches for `Accent the first beat of each bar` and `Show the count on screen`. For silence, a seconds stepper in the same place.
- **Tempo:** the BPM large, with a `Confident` badge when two sources agree (Decision 5); `−1`, `+1`, `÷2`, `×2` chips; meter chips (`4/4`, `3/4`, `6/8`, `Other`); a `Music comes in on beat` stepper with a one-line explanation of pickups. A compound meter is saved as dotted beats with a `beatUnit` of 8, as the file tempo counts it (6/8 is two beats, 12/8 is four), so the sheet reads any `beatUnit` of 8 as compound and shows `beatsPerBar × 3` / 8; `Other` steps the beats in a bar and keeps the beat unit. Under `Where the tempo came from`, one card per source with its value and a one-line note (what was checked, whether it agrees). Below them, `Tap the tempo` and `Look up online` buttons.
- **Tap pad:** a large round pad showing the running BPM and tap count, a note that tapping while the track plays also finds the first beat, and `Start over` / `Use <bpm>` buttons.
- **Double or half:** when a source offers both readings (for example analysis 177 with a half candidate at 88.5), its card shows both as `Use` chips, with a note to count at the speed the beat is felt.
- **Online lookup:** an editable query pre-filled from the tags or the cleaned-up file name, a note that only the title and artist are sent, match cards (title, BPM, artist and album, whether it agrees with the audio check, a `Use` chip), and the `Tempo data from GetSongBPM.com` credit link. Built only if spike 1.2 allows (task 4.5).
- **Starting note:** a section switch; the note in a tile with where it came from ("Alto's first note in the score") and `Pick on the piano instead`; `Organ` / `Piano`; `How long it sounds`: `First beat` / `Until the music` / `Into it` (the last reveals a beats stepper); a level slider showing dB (default −12 dB).
- **Start point:** a line saying the file is not changed; the first seconds of waveform with one handle and the part before it dimmed; the time (`Starts at 1.160 s`); `−100 ms`, `−10 ms`, `+10 ms`, `+100 ms`; `Align to first beat` and `Preview` (the last bar of the count into the music).
- **Footer:** `Remove intro`, in the danger colour.
- **Punch sheet:** under `Before you sing`, after `Pre-roll`, switches for `Count in` and `Starting note`, each with a line naming where its values come from (the track's intro, or Tap and a typed BPM when the track has no tempo), and a note when count is added because `In` is close to the start.
- **During playback:** a card beside the transport with the current beat number in a ring, `Bar n of m`, one dot per beat of the bar, a note chip while the starting note sounds, and a `Skip intro` button.

## Risks / Trade-offs

- **Join precision on web** (Decision 3) is the main technical risk. If the spike fails, a lead-in still works, but the count can be up to tens of milliseconds off, and the trim is then used to compensate per device.
- **Online values can be wrong for this file** (time-stretched, re-pitched, covers). The cross-check and the required confirmation keep that from being silent.
- **Analysis on a cappella or rubato material** is unreliable. Tap tempo stays the fallback, and analysis is labelled as a suggestion.
- **Third-party terms and availability** (GetSongBPM attribution, Deezer's undocumented limits) may change. The lookup is optional and fails gracefully.

## Open Questions

- Should a loop's repeat optionally replay the intro (`On every repeat`)? The current decision is no (Decision 2), but it is cheap to add as an option.
- Does the starting tone want an arpeggio or chord option (for example the key's tonic triad) beside the single note?
- Should the `bpm` tempo source in the speed control be built on top of the stored tempo in a follow-up change?
