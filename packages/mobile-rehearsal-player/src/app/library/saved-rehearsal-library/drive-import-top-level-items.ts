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

/** The nodes one or more runs of an import put at its destination's top level. */
export type DriveImportTopLevelIds = {
  destinationFolderId: string;
  folderIds: ReadonlySet<string>;
  linkIds: ReadonlySet<string>;
};

/**
 * What one run of a Drive import put at the top level of its destination, for
 * `Move N items…` (unified-folder-browser 5.4): the folders it created there
 * (with their contents) and the links it added there.
 */
export const getDriveImportTopLevelIds = ({
  outcomes,
  plan,
}: Omit<TopLevelImportOptions, 'tree'>): DriveImportTopLevelIds => {
  const { destinationFolderId } = plan;
  const statusOf = (itemKind: string, itemId: string) =>
    outcomes.find(
      (outcome) => outcome.itemKind === itemKind && outcome.itemId === itemId,
    )?.status;
  const isLinkedTrack = (status: DriveImportOutcome['status'] | undefined) =>
    status !== undefined && LINKED_TRACK_STATUSES.has(status);

  return {
    destinationFolderId,
    folderIds: new Set(
      plan.folders
        .filter(
          (intent) =>
            isDestination(intent.parent, destinationFolderId) &&
            statusOf('folder', intent.libraryFolderId) === 'created',
        )
        .map(({ libraryFolderId }) => libraryFolderId),
    ),
    linkIds: new Set(
      plan.tracks
        .filter(
          (intent) =>
            isDestination(intent.targetFolder, destinationFolderId) &&
            isLinkedTrack(statusOf('source', intent.canonicalSourceId)),
        )
        .map(({ libraryFileLinkId }) => libraryFileLinkId),
    ),
  };
};

/**
 * Every run's top-level nodes together (unified-folder-browser F.6): a retry
 * adds what it created to what the first run did. A run into another
 * destination starts over.
 */
export const mergeDriveImportTopLevelIds = (
  earlier: DriveImportTopLevelIds | null,
  next: DriveImportTopLevelIds,
): DriveImportTopLevelIds =>
  earlier && earlier.destinationFolderId === next.destinationFolderId
    ? {
        destinationFolderId: next.destinationFolderId,
        folderIds: new Set([...earlier.folderIds, ...next.folderIds]),
        linkIds: new Set([...earlier.linkIds, ...next.linkIds]),
      }
    : next;

/**
 * Those nodes as they stand in the tree. Items already moved away, or never
 * written, are left out, so the count follows the tree.
 */
export const selectDriveImportTopLevelItems = (
  ids: DriveImportTopLevelIds | null,
  tree: RehearsalLibraryFileTree | null,
): PlacementItem[] => {
  if (!ids || !tree) {
    return [];
  }

  const { destinationFolderId } = ids;

  return [
    ...tree.folders
      .filter(
        (folder) =>
          ids.folderIds.has(folder.id) &&
          folder.parentFolderId === destinationFolderId,
      )
      .map((folder): PlacementItem => ({ folder, kind: 'folder' })),
    ...tree.fileLinks
      .filter(
        (fileLink) =>
          ids.linkIds.has(fileLink.id) &&
          fileLink.parentFolderId === destinationFolderId,
      )
      .map((fileLink): PlacementItem => ({ fileLink, kind: 'link' })),
  ];
};
