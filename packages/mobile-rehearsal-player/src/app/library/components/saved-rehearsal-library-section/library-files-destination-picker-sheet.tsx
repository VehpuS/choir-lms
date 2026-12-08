import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
} from '@org/audio-library-models';
import { useMemo } from 'react';

import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import { FolderPickerSheet } from '../folder-browser';
import type { FolderPickerChooseResult } from '../folder-browser/model/folder-picker-flow';
import type { FolderBrowserLocation } from '../folder-browser/model/navigation';
import { createLibraryFolderSource } from '../folder-browser/sources/library-folder-source';
import {
  buildLibraryFilesDestinationRule,
  describeLibraryFilesDestinationEyebrow,
  getLibraryFilesDestinationVerb,
  getLibraryFilesRowOriginFolderId,
  toLibraryFilesPickerResult,
  type PendingLibraryFilesDestinationAction,
} from './library-files-destination-picker-model';
import type { useLibraryFilesPlacementFlow } from './use-library-files-placement-flow';

type LibraryFilesDestinationPickerSheetProps = {
  action: PendingLibraryFilesDestinationAction | null;
  files: UseLibraryFilesResult;
  isVisible: boolean;
  placement: Pick<
    ReturnType<typeof useLibraryFilesPlacementFlow>,
    | 'closeDestinationPicker'
    | 'destinationPickerPath'
    | 'setPendingRenameRow'
    | 'setRenameDraftName'
    | 'submitDestination'
  >;
};

/**
 * A Files row's `Move` / `Copy` destination, in the shared folder picker. It
 * opens in the row's folder (or where the user last chose, after a rename),
 * and shares its recent destinations with every library move.
 */
export const LibraryFilesDestinationPickerSheet = ({
  action,
  files,
  isVisible,
  placement,
}: LibraryFilesDestinationPickerSheetProps) => {
  const { tree } = files;
  const source = useMemo(
    () =>
      tree
        ? createLibraryFolderSource({
            createFolder: async (parentFolderId, name) => {
              const result = await files.createFolder(name, { parentFolderId });

              // The picker shows the issue itself, not the Files banner.
              files.clearIssue();

              return result;
            },
            tree,
          })
        : null,
    // `files` is a fresh object each render; the tree is what the source reads.
    [tree],
  );
  const foldersById = useMemo(
    () => indexRehearsalLibraryFolders(tree?.folders ?? []),
    [tree],
  );

  if (!action || !source) {
    return null;
  }

  const originFolderId = getLibraryFilesRowOriginFolderId(action.row);
  const initialPath: readonly FolderBrowserLocation[] =
    placement.destinationPickerPath ??
    getFolderAncestorPath(originFolderId ?? '', foldersById).map((folder) => ({
      id: folder.id,
      name: folder.name,
      rootId: source.roots[0].id,
    }));

  const choose = async (
    path: readonly FolderBrowserLocation[],
    visibleName?: string,
  ): Promise<FolderPickerChooseResult> =>
    toLibraryFilesPickerResult({
      action,
      onRenameBeforeRetry: (suggestedName) => {
        placement.setPendingRenameRow(action.row);
        placement.setRenameDraftName(suggestedName);
      },
      result: await placement.submitDestination(path, visibleName),
      retryCopy: (suggestedName) => choose(path, suggestedName),
    });

  return (
    <FolderPickerSheet
      eyebrow={describeLibraryFilesDestinationEyebrow(action)}
      folderExists={(folderId) => foldersById.has(folderId)}
      initialPath={initialPath.length > 0 ? initialPath : undefined}
      isVisible={isVisible}
      onChoose={(_folder, path) => choose(path)}
      onClose={placement.closeDestinationPicker}
      originFolderId={originFolderId}
      recentPurpose="library-move"
      rootEyebrow="Library"
      rule={buildLibraryFilesDestinationRule(action, foldersById)}
      searchEverywhereLabel="the whole library"
      source={source}
      title="Choose a folder"
      verb={getLibraryFilesDestinationVerb(action)}
    />
  );
};
