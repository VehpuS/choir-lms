import {
  isCompositeLoop,
  type CompositeTrack,
  type NamedLoop,
} from '@org/audio-library-models';

/**
 * Whether the loops list needs a fresh read because a composite changed under
 * it: a loop made on a composite that is gone (its loops went with it) or was
 * renamed (the loop shows the composite's name). An empty composite list
 * before the store's first read says nothing, so the caller says whether the
 * list is known; an empty one after the last composite was deleted is.
 */
export const hasStaleCompositeLoops = (
  loops: readonly Pick<NamedLoop, 'ownerKind' | 'sourceId' | 'sourceName'>[],
  composites: readonly Pick<CompositeTrack, 'id' | 'name'>[],
  options: { compositesKnown?: boolean } = {},
): boolean => {
  if (!(options.compositesKnown ?? composites.length > 0)) {
    return false;
  }

  const nameById = new Map(composites.map(({ id, name }) => [id, name]));

  return loops.some(
    (loop) =>
      isCompositeLoop(loop) && nameById.get(loop.sourceId) !== loop.sourceName,
  );
};
