import {
  getCompositeLibraryDurationMs,
  getStemTrackId,
  isCompositeLoop,
  isCompositeShortened,
  trimCompositeLoopToLength,
  type CompositeLoopPastEndRule,
  type CompositeTrack,
  type DriveAudioSource,
  type NamedLoop,
} from '@org/audio-library-models';

/**
 * A composite's length only when every stem's length is known: a stem whose
 * track is missing from the library, or not measured yet, makes it unknown, so
 * a composite that only looks shorter never cuts its loops.
 */
export const getKnownCompositeLengthMs = (
  composite: Pick<CompositeTrack, 'stems'>,
  getTrack: (trackId: string) => DriveAudioSource | undefined,
): number | undefined => {
  const sources: DriveAudioSource[] = [];

  for (const stem of composite.stems) {
    const trackId = getStemTrackId(stem);

    if (trackId === undefined) {
      continue;
    }

    const track = getTrack(trackId);

    if (track?.durationMs === undefined) {
      return undefined;
    }

    sources.push(track);
  }

  return getCompositeLibraryDurationMs(composite, { sources });
};

export type CompositeLoopTrimDeps = {
  lengthOf: (composite: CompositeTrack) => number | undefined;
  listLoops: () => Promise<readonly NamedLoop[]>;
  saveLoop: (loop: NamedLoop) => Promise<unknown>;
  deleteLoop: (loopId: string) => Promise<unknown>;
  pastEnd: CompositeLoopPastEndRule;
  now: () => string;
};

/**
 * After the user removed, moved or relinked a stem: when the composite got
 * shorter, its loops that ran past the new end are cut there for good
 * (composite-loops-and-markers 6.4). Resolves with how many loops changed.
 */
export const trimLoopsOfShortenedComposite = async (
  before: CompositeTrack,
  after: CompositeTrack,
  deps: CompositeLoopTrimDeps,
): Promise<number> => {
  const lengthMs = deps.lengthOf(after);

  if (!isCompositeShortened(deps.lengthOf(before), lengthMs)) {
    return 0;
  }

  const loops = (await deps.listLoops()).filter(
    (loop) => isCompositeLoop(loop) && loop.sourceId === after.id,
  );
  const now = deps.now();
  let changed = 0;

  // One at a time: each save or delete rewrites the whole loops collection.
  for (const loop of loops) {
    const trim = trimCompositeLoopToLength(loop, lengthMs, {
      pastEnd: deps.pastEnd,
      now,
    });

    if (trim.outcome === 'trimmed') {
      await deps.saveLoop(trim.loop);
      changed += 1;
    } else if (trim.outcome === 'removed') {
      await deps.deleteLoop(loop.id);
      changed += 1;
    }
  }

  return changed;
};
