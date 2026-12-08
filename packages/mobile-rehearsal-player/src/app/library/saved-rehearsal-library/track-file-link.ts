import type { RehearsalLibraryFileLinkNode } from '@org/audio-library-models';

import { createUniqueNodeId } from './library-files-operation-helpers';

/** The link that files a saved track in one library folder. */
export const buildTrackFileLink = (
  trackId: string,
  parentFolderId: string,
): RehearsalLibraryFileLinkNode => ({
  entityId: trackId,
  entityKind: 'track',
  id: createUniqueNodeId(`file-link:track:${trackId}`),
  parentFolderId,
});
