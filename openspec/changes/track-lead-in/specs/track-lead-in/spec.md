## ADDED Requirements

### Requirement: A track or loop can have an intro

The system SHALL let the user give a saved track, an adjusted track, or a saved loop an intro made of any combination of a lead-in, a starting tone and, for tracks, a start trim. The intro SHALL be stored with the item, carried in the library bundle, and edited from an `Intro` sheet reached from the item's actions and from the playback view. An adjusted track SHALL use its parent track's intro unless it has its own. A loop SHALL NOT inherit its track's intro.

#### Scenario: Setting an intro on a track

- **WHEN** a user opens `Intro` on a track, chooses a two-bar count at 96 BPM in 4/4, and saves
- **THEN** the track stores that intro, and the library bundle written afterwards contains it

#### Scenario: A section with its own intro

- **WHEN** a user saves a section as a loop and gives the loop a one-bar count
- **THEN** starting the loop plays that count, and starting the full track does not

### Requirement: The lead-in can be silent or a count

The lead-in SHALL be either silent for a chosen number of seconds (0.5 to 30) or a count of 1 to 8 bars or 1 to 32 beats at the intro's tempo. A count SHALL offer an accented downbeat and a visual count beside the transport. When a pickup beat k is set, the count SHALL stop before beat k of its last bar, so the music enters on beat k.

#### Scenario: Count with a pickup

- **WHEN** an intro counts one bar of 4/4 at 60 BPM with the music starting on beat 4
- **THEN** the system plays clicks at 0, 1 and 2 seconds and starts the track at 3 seconds

#### Scenario: Silent lead-in

- **WHEN** an intro has a 3 second silent lead-in
- **THEN** the track starts 3 seconds after Play and nothing is heard before it

### Requirement: An intro can sound a starting tone

The system SHALL let the user add a starting tone: a note picked on the piano or suggested from the attached sheet music (the first note of the user's preferred part), played with the organ or piano voice at an adjustable level. The tone SHALL either sound for the first beat of the count, sound until the music starts, or continue into the music for a chosen number of beats and fade out. The tone MAY be used without a count.

#### Scenario: Tone suggested from the score

- **WHEN** the track has sheet music and the user's preferred part is Alto, whose first note is A3
- **THEN** the `Intro` sheet suggests A3 as the starting tone

#### Scenario: Tone into the music

- **WHEN** the tone is set to continue for two beats into the music
- **THEN** it keeps sounding for two beats after the track starts and then fades out

### Requirement: A track's start can be trimmed so the music lands on the count

The system SHALL let the user set a start trim in milliseconds on a track's intro. The trim SHALL be set by dragging a handle on the waveform, by nudges of 10 ms and 100 ms, or by `Align to first beat` when analysis found the beat phase, and it SHALL offer a preview of the last bar of the count into the music. The trim SHALL apply only when the intro plays, SHALL never change the file, and SHALL be clamped to between 0 and one second before the track's end.

#### Scenario: Trimmed start

- **WHEN** a track's intro has a trim of 1,400 ms
- **THEN** the track starts from 1.4 s after its lead-in, and scrubbing to 0:00 later still reaches the true start

### Requirement: The intro plays only when an item starts from its beginning

The system SHALL play an item's intro when the item starts from its beginning: Play on a stopped item, Play from the start, and a queue or playlist advance into it. It SHALL NOT play the intro on resume, seek, scrub, marker jump, or a loop's repeat. A `Skip` control SHALL start the item at once during the lead-in. A `Play intros` setting, on by default, SHALL turn every intro off when switched off.

#### Scenario: Resume does not replay the intro

- **WHEN** a user pauses a track during its first bar and presses Play again
- **THEN** playback resumes without the lead-in

#### Scenario: Playlist advance

- **WHEN** a playlist advances into a track that has an intro
- **THEN** the intro plays before the track, and audio keeps playing through the lead-in

### Requirement: Shaping applies to the intro

The count SHALL run at the intro's tempo multiplied by the item's speed multiplier, and the starting tone SHALL be transposed by the item's pitch shift.

#### Scenario: Slowed down and transposed

- **WHEN** an item with a 100 BPM count and an A3 tone plays at 0.80× and −2 st
- **THEN** the count runs at 80 BPM and the tone sounds G3

### Requirement: The tempo comes from several sources and is confirmed by the user

The system SHALL offer the tempo from typed entry, tap tempo, an attached MIDI or MusicXML file, local beat analysis of the audio, and, once it is built (see the next requirement), an online lookup. It SHALL show the candidates it found, pre-fill the most confident one, offer `×2` and `÷2`, and save a tempo only after the user confirms it, storing its source. A tempo SHALL be marked confident only when two independent sources agree within 2% (allowing a factor of 2). When sources disagree, both SHALL be shown.

#### Scenario: Online and analysis agree

- **WHEN** the online lookup returns 128 BPM and local analysis returns 64.2 BPM
- **THEN** the sheet pre-fills 128 BPM marked as confident, with both sources listed

#### Scenario: Online value does not match the file

- **WHEN** the online lookup returns 120 BPM and local analysis returns 108 BPM
- **THEN** both values are shown with a note that this file may differ from the original recording, and neither is marked confident

#### Scenario: Tap tempo

- **WHEN** a user taps eight times at a steady 0.75 s interval
- **THEN** the tempo field shows 80 BPM with the source `tap`

### Requirement: Online tempo lookup is explicit and attributed

The online lookup is deferred (decided 2026-12-18): it is built only if GetSongBPM, measured with a key, finds enough of the choir's sample tracks, and until then the sheet has no `Look up tempo online`. When built, the web version SHALL use GetSongBPM only, called from the browser with no proxy; it SHALL NOT use Deezer (which the browser cannot read) or AcoustID (which needs each user's own key from 1 January 2027 and returns no tempo). The system SHALL look a tempo up online only when the user chooses `Look up tempo online`. It SHALL match from the file's tags and then from its cleaned-up name and let the user choose among the matches. It SHALL send only the title and artist. It SHALL show the data provider's attribution wherever a tempo from that provider is shown. A failed or empty lookup SHALL leave the other sources usable.

#### Scenario: Matching from the file name

- **WHEN** a track named `Bohemian Rhapsody - Alto 2.mp3` without tags is looked up
- **THEN** the system searches for `Bohemian Rhapsody` and lists the matches with their tempo for the user to choose

#### Scenario: Lookup unavailable

- **WHEN** the lookup service cannot be reached
- **THEN** the sheet says the lookup failed and the typed, tap, file and analysis sources still work

### Requirement: The punch pre-roll can use the lead-in

The punch setup SHALL offer a count-in and a starting tone for its pre-roll, using the track's intro tempo and tone when set. When the time before `In` is shorter than the pre-roll, the system SHALL synthesize the missing lead-in before the track starts, so a punch at the start of a track still gets its full pre-roll.

#### Scenario: Punch near the start

- **WHEN** a punch range has `In` at 1.5 s and a 3 second pre-roll with a count-in
- **THEN** the count starts 1.5 s before the track, continues over the track's first 1.5 s, and recording starts at `In`
