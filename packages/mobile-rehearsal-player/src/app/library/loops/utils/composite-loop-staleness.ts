import {
  isCompositeLoop,
  type CompositeTrack,
  type NamedLoop,
} from '@org/audio-library-models';

/**
 * Whether the loops list needs a fresh read because a composite changed under
 * it: a loop made on a composite that is gone (its loops went with it) or was
 * renamed (the loop shows the composite's name). An empty composite list is
 * the store before its first read, so it says nothing.
 */
export const hasStaleCompositeLoops = (
  loops: readonly Pick<NamedLoop, 'ownerKind' | 'sourceId' | 'sourceName'>[],
  composites: readonly Pick<CompositeTrack, 'id' | 'name'>[],
): boolean => {
  if (composites.length === 0) {
    return false;
  }

  const nameById = new Map(composites.map(({ id, name }) => [id, name]));

  return loops.some(
    (loop) =>
      isCompositeLoop(loop) && nameById.get(loop.sourceId) !== loop.sourceName,
  );
};
