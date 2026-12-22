## Context

A composite stem references a library track by id. A recording is stored separately, with a clock anchor that ties it to the track it was made over, and `audio-mixing` already fits a recording to a timeline. Recording over a composite is not possible today, so users record over a single track and want that take in the composite.

## Goals / Non-Goals

**Goals:**

- Add a recording to a composite as a stem, aligned and mixable like any other stem.

**Non-Goals:**

- Recording live over a composite's mix.
- Changing how recordings are made over a track.

## Decisions

- **Stem source kind:** a stem references either a track or a recording. A recording stem carries `recording: { id, durationMs }`; without it the stem is a track stem. `trackId` stays on every stem: for a recording stem it is the track the recording was sung over, the same way a playlist entry keeps its track in `sourceId` next to a `recordingId`. `getStemSourceKind` and `getStemTrackId` (the track whose audio the stem plays, `undefined` for a recording stem) are what audio paths read (availability, length, loading, waveform, export, offline); content paths (lyrics, sheet music, the stem options subtitle) keep reading `trackId`, so a recording of the Alto part shows the Alto lyrics and score. Alternative: save the recording as a library track first, rejected because it copies audio and clutters the Library. Alternative: a union stem type, rejected because every stem reader would have to narrow it.
- **Length:** `recording.durationMs` is copied onto the stem when it is added. A recording's audio never changes after it is saved, so the copy stays right, and the composite's length never needs the recordings store (the Library rows, the playlist queue and the runtime read composites synchronously).
- **Alignment** is worked out once, when the stem is added, and stored as the stem's `offsetMs`: the offset of the composite's stem for the recording's track, plus where the recording's first playing stretch sits on that track (`trackStartMs - recordingStartMs`), plus the recording's nudge (a positive nudge plays it later). The stem options offset steppers fine-tune it like any stem. A take that paused, seeked or looped lines up for its first stretch only (follow-up).
- **Which recordings can be added:** a finished recording whose track is a track stem of the composite, recorded at normal speed and pitch (a slowed or transposed take would drift or clash; stretching it is a follow-up). Others are listed but disabled with the reason. The same recording cannot be added twice to one composite.
- **Entry points:** `Add recording as stem` at the bottom of the Mix panel's stem rows (the composite's stem list), and `Add to composite` on a recording's row menu in the Recordings list. Each opens a picker sheet: recordings that fit this composite, or composites that contain this recording's track. `Add to composite` is offered only when at least one composite contains the track.
- **Default name and part:** `<stem name> (<recording name>)`, for example `Alto (Recording 2)`, from the stem of the recording's track. The new stem is marked `This is my part`, moving the mark from any other stem, so `My part` and the `Without my part` presets treat the take as the user's part.
- **Prepared stems cache:** the key is already composite, stem and content version; a recording stem's content version is `recording:<id>`, so re-linking a stem between a track and a recording never reuses the other's audio.
- **Loading:** a recording stem reads the recording's WAV from the recordings store and is prepared like a track stem. A recording that is gone raises `StemMissingError`, so the stem is flagged and the rest play.
- **Deleting the recording** shows the stem as missing, like a deleted track. Where the recordings list is known (the Mix panel, the export sheet), the stem shows `Recording deleted`; elsewhere the stem counts as present until loading finds it gone. Re-link on a missing recording stem points it at a library track and drops the recording.
- **Playing after adding:** the engine is built from the stems when the composite starts and has no live stem changes, so a stem added while the composite plays sounds from its next start; the confirmation says so (follow-up to reload in place).
- **Backups and shares:** a recording stem goes into a bundle only with its recording (bundle id mapped, like playlist entries); otherwise it is left out of the bundle. Import maps the recording id back.

## Risks / Trade-offs

- [Prepared stems cache keyed by track id] → the key is per stem with a recording content version.
- [Stem offset meaning differs for recordings] → the offset is computed once and is then an ordinary stem offset, covered by model specs.
- [A deleted recording still looks present in Library rows] → loading flags it; the Mix panel shows it.
