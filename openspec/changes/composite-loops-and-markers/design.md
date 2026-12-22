## Context

`composite-tracks` stores a composite as a record of stems plus a mix, with a `markers` field already carried on the record and `createCompositeOwnerSources` to present a composite as an owner. The loop builder and marker editor take a track, and the loops collection is keyed by a saved source. A composite plays through its own engine, so a loop range maps to the mix timeline, not a media element.

## Goals / Non-Goals

**Goals:**

- A composite can own loops and markers in composite time, listed and played like a track's.
- One write path per kind: markers on the composite record, loops in the loops collection.

**Non-Goals:**

- Copying stem markers into a composite.
- Recording over a composite (see `composite-recording-stems`).
- Per-stem loops.

## Decisions

- **Owner kind:** a loop gets an owner of kind `composite` with the composite id, instead of a fake track source. Alternative: a synthetic source per composite, rejected because it leaks into track lists.
  - **Refined (2026-12-18, task 1.1):** `composite-tracks` 3.7 already plays a loop whose `sourceId` is a composite id on the composite engine, through the synthetic source that `createCompositeOwnerSources` builds in memory. So the stored loop keeps `sourceId` = the composite id and `sourceName` = its name, and gains `ownerKind: 'composite'` (absent means a track). The kind lets storage refresh the name from the composite, drop the loop with the composite, and tell a composite whose record is gone from a track that left the library, without asking for the composites list. The synthetic sources are only joined to the track sources in an owner list used where loops and markers are resolved (`ownerSources`), never in the Tracks list, search or bulk selection, so the rejected leak does not happen.
- **Markers live on the composite record**, saved with the composite store's `edit`, so deleting a composite deletes them.
- **Entry points are explored with the user first** (playback sheet overflow, Composites row menu, Files composite menu, Mix panel) and recorded here before building.
  - **Chosen (2026-12-18, task 1.1, chosen by Claude without a design session, for Moshe to review):**
    - **Playback sheet overflow** while a composite plays: `Make loop` (from the playhead, as for a track), `Markers` and `Add marker here`, in the same order as for a track. While a composite loop plays: `Edit loop`, `Markers` (the composite's, listed inside the loop's range) and `Add marker here`. A waveform long-press adds a marker on a composite as on a track.
    - **Composites view row menu and Files composite row menu** (they share `resolveCompositeContentActions`): `Make loop`, `View loops` and `Markers`, after `Lyrics` and `Sheet music`.
    - **Mix panel:** no entry. It stays about the mix; loops and markers are reached from the overflow above it.
    - **Where they are listed:** a composite's loops are in the Loops view with the other loops, labelled `<composite name> loop` like a track's, and in the per-owner loop view that `View loops` opens. Its markers are in the `Markers` sheet and on the playback waveform. A composite loop plays in playlists, folders and the queue like a track loop.
    - **Not offered:** `Edit tags`, `Original recording`, `Intro` and `Recordings` for a composite, which have no composite meaning yet.

## Risks / Trade-offs

- [Loop range depends on composite length, which changes when a stem is added or offset] → store ranges in composite time and clamp on read.
- [Existing lists assume a track owner] → route them through owner sources, covered by specs.

## Open Questions

- None open. The entry points above were chosen without a design session; Moshe can move or drop any of them.
