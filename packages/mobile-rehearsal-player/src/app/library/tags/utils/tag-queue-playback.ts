import { getCompositesSnapshot } from '../../composite/store/composite-store-instance';
import { getRecordingsSnapshot } from '../../recording/recordings-store-instance';
import {
  createLoopPlayableItem,
  createTrackPlayableItem,
  isSourcePlayable,
  withCompositeOwnerSources,
  type CompositeTrack,
  type DriveAudioSource,
  type NamedLoop,
  type PlayableItem,
  type RehearsalLibraryFileLinkNode,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';
import {
  resolveFolderPlayableItems,
  resolvePlaylistItems,
  type RehearsalLibraryTagMatch,
} from '@org/audio-library-runtime';
import { flatMap, keyBy } from 'es-toolkit/compat';

import { dedupePlayableItems } from '../../playlists/utils/transient-queue-session';

export const resolveTagQueuePlayableItems = (
  matches: RehearsalLibraryTagMatch[],
  options: {
    fileLinks: RehearsalLibraryFileLinkNode[];
    folders: RehearsalLibraryFolderNode[];
    loops: NamedLoop[];
    sources: DriveAudioSource[];
    /** Defaults to the composite store's current list. */
    composites?: readonly CompositeTrack[];
  },
): PlayableItem[] => {
  const composites = options.composites ?? getCompositesSnapshot();
  // A loop's owner is a track or a composite, so loops look up both
  // (composite-loops-and-markers 6.5).
  const ownersById: Partial<Record<string, DriveAudioSource>> = keyBy(
    withCompositeOwnerSources(options.sources, composites),
    (source) => source.id,
  );

  const items = flatMap(matches, (match) => {
    if (match.kind === 'track') {
      return isSourcePlayable(match.item)
        ? [createTrackPlayableItem(match.item)]
        : [];
    }

    if (match.kind === 'loop') {
      const source = ownersById[match.item.sourceId];

      return source && isSourcePlayable(source)
        ? [createLoopPlayableItem(match.item, source)]
        : [];
    }

    if (match.kind === 'playlist') {
      return resolvePlaylistItems(
        match.item,
        options.loops,
        options.sources,
        getRecordingsSnapshot(),
        composites,
      );
    }

    return resolveFolderPlayableItems(
      match.item,
      options.folders,
      options.fileLinks,
      options.loops,
      options.sources,
      composites,
    );
  });

  return dedupePlayableItems(items);
};
