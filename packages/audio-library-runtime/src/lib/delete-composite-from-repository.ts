import {
  isCompositeLoop,
  type CompositeTrack,
} from '@org/audio-library-models';
import { filter } from 'es-toolkit/compat';

import { updateStoredComposites } from './composites-storage';
import type { PracticeRepository } from './practice-repository';
import {
  persistSynchronizedLibraryFileTree,
  writeStoredCollection,
} from './practice-repository-storage';

/**
 * Removes a composite with the loops made on it (composite-loops-and-markers
 * 2.2); its markers live on the record, so they go with it. The stems'
 * tracks and their own loops stay. Playlist entries are left as they are and
 * read as unavailable, as for any loop or composite that was deleted.
 */
export const deleteCompositeFromRepository = async (
  repository: Pick<
    PracticeRepository,
    | 'listComposites'
    | 'listLoops'
    | 'listPlaylists'
    | 'listSheetMusic'
    | 'listSources'
  >,
  ownerId: string,
  compositeId: string,
): Promise<CompositeTrack[]> => {
  const nextComposites = await updateStoredComposites(ownerId, (composites) =>
    composites.filter(({ id }) => id !== compositeId),
  );
  const loops = await repository.listLoops(ownerId);
  const nextLoops = filter(
    loops,
    (loop) => !(isCompositeLoop(loop) && loop.sourceId === compositeId),
  );

  if (nextLoops.length !== loops.length) {
    await writeStoredCollection('loops', ownerId, nextLoops);
  }

  await persistSynchronizedLibraryFileTree(repository, ownerId, {
    composites: nextComposites,
    loops: nextLoops,
    playlists: await repository.listPlaylists(ownerId),
    sheetMusic: await repository.listSheetMusic(ownerId),
    sources: await repository.listSources(ownerId),
  });

  return nextComposites;
};
