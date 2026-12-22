import {
  createCompositeOwnerSources,
  isCompositeSource,
} from './composite-playable.ts';
import type { CompositeTrack } from './composite-track.ts';
import type { DriveAudioSource, NamedLoop } from './rehearsal-domain.ts';

/**
 * A loop can belong to a composite (composite-loops-and-markers design, Owner
 * kind): it keeps `sourceId` = the composite id and `sourceName` = its name,
 * and says so with `ownerKind`, so storage can follow the composite without
 * mistaking it for a track that left the library.
 */

export type LoopOwnerKind = NonNullable<NamedLoop['ownerKind']>;

type OwnerComposite = Pick<
  CompositeTrack,
  'id' | 'name' | 'createdAt' | 'stems' | 'markers'
>;

/** Whether the loop belongs to a composite rather than a saved track. */
export const isCompositeLoop = (loop: Pick<NamedLoop, 'ownerKind'>): boolean =>
  loop.ownerKind === 'composite';

/** The owner kind a new loop on this source stores: none for a track. */
export const resolveLoopOwnerKind = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): LoopOwnerKind | undefined =>
  isCompositeSource(source) ? 'composite' : undefined;

/** The owner fields a new loop on this source stores, to spread into it. */
export const resolveLoopOwnerFields = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): Pick<NamedLoop, 'ownerKind'> => {
  const ownerKind = resolveLoopOwnerKind(source);

  return ownerKind ? { ownerKind } : {};
};

/**
 * The saved tracks followed by each composite's synthetic source: the owner
 * list for code that resolves a loop or a marker to the audio it belongs to.
 * Never use it where the list means "the tracks" (the Tracks view, search,
 * bulk selection), or composites would show up as tracks.
 */
export const withCompositeOwnerSources = (
  sources: readonly DriveAudioSource[],
  composites: readonly OwnerComposite[],
): DriveAudioSource[] => {
  if (composites.length === 0) {
    return [...sources];
  }

  return [...sources, ...createCompositeOwnerSources(composites, { sources })];
};
