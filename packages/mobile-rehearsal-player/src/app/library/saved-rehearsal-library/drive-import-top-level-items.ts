import type { PlacementItem } from '@org/audio-library-runtime';
import type { RehearsalLibraryFileTree } from '@org/audio-library-models';

import type {
  DriveImportFolderTarget,
  DriveImportPlan,
} from './drive-import-planner';
import type { DriveImportOutcome } from './drive-import-status';

type TopLevelImportOptions = {
  outcomes: readonly DriveImportOutcome[];
  plan: Pick<DriveImportPlan, 'destinationFolderId' | 'folders' | 'tracks'>;
  tree: RehearsalLibraryFileTree | null;
};

// A track counts once the import gave it a new link: a new or reused source.
// An `already-present` track was there before, so it is not the import's.
const LINKED_TRACK_STATUSES = new Set<DriveImportOutcome['status']>([
  'created',
  'reused',
]);

const isDestination = (target: DriveImportFolderTarget, folderId: string) =>
  target.kind === 'library-folder' && target.folderId === folderId;

/**
 * What a finished Drive import put at the top level of its destination, for
 * `Move N items…` (unified-folder-browser 5.4): the folders it created there
 * (with their contents) and the links it added there. Items already moved
 * away, or never written, are left out, so the count follows the tree.
 */
export const getDriveImportTopLevelItems = ({
  outcomes,
  plan,
  tree,
}: TopLevelImportOptions): PlacementItem[] => {
  if (!tree) {
    return [];
  }

  const { destinationFolderId } = plan;
  const statusOf = (itemKind: string, itemId: string) =>
    outcomes.find(
      (outcome) => outcome.itemKind === itemKind && outcome.itemId === itemId,
    )?.status;
  const createdFolderIds = new Set(
    plan.folders
      .filter(
        (intent) =>
          isDestination(intent.parent, destinationFolderId) &&
          statusOf('folder', intent.libraryFolderId) === 'created',
      )
      .map(({ libraryFolderId }) => libraryFolderId),
  );
  const linkIds = new Set(
    plan.tracks
      .filter((intent) => {
        const status = statusOf('source', intent.canonicalSourceId);

        return (
          isDestination(intent.targetFolder, destinationFolderId) &&
          status !== undefined &&
          LINKED_TRACK_STATUSES.has(status)
        );
      })
      .map(({ libraryFileLinkId }) => libraryFileLinkId),
  );

  return [
    ...tree.folders
      .filter(
        (folder) =>
          createdFolderIds.has(folder.id) &&
          folder.parentFolderId === destinationFolderId,
      )
      .map((folder): PlacementItem => ({ folder, kind: 'folder' })),
    ...tree.fileLinks
      .filter(
        (fileLink) =>
          linkIds.has(fileLink.id) &&
          fileLink.parentFolderId === destinationFolderId,
      )
      .map((fileLink): PlacementItem => ({ fileLink, kind: 'link' })),
  ];
};
