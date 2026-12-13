import type { RehearsalLibraryFoldersById } from '@org/audio-library-models';

import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import type { LibraryFilesOperationResult } from '../../saved-rehearsal-library/library-files-operation-helpers';
import {
  allowEveryDestination,
  blockMoveIntoSelection,
  blockMoveToOrigin,
  combineDestinationRules,
  type FolderBrowserDestinationRule,
  type FolderPickerVerb,
} from '../folder-browser/model/destination-rules';
import type { FolderPickerChooseResult } from '../folder-browser/model/folder-picker-flow';

/** A Files row waiting for a destination from its `Move` or `Copy` menu action. */
export type PendingLibraryFilesDestinationAction = {
  kind: 'copy' | 'move';
  row: LibraryFilesRow;
};

/** The folder a row sits in: where its picker opens and what reads `(current folder)`. */
export const getLibraryFilesRowOriginFolderId = (
  row: LibraryFilesRow,
): string | null =>
  row.kind === 'folder'
    ? row.folder.parentFolderId
    : row.fileLink.parentFolderId;

export const getLibraryFilesDestinationVerb = (
  action: PendingLibraryFilesDestinationAction,
): FolderPickerVerb => (action.kind === 'copy' ? 'Copy' : 'Move');

/** The sheet's eyebrow over `Choose a folder`: `Move “Ave verum — alto”`. */
export const describeLibraryFilesDestinationEyebrow = (
  action: PendingLibraryFilesDestinationAction,
) => `${getLibraryFilesDestinationVerb(action)} “${action.row.label}”`;

/**
 * Where a row can go. A move cannot go into the folder being moved or below
 * it, nor where the row already is; a copy can go anywhere, its own folder
 * included.
 */
export const buildLibraryFilesDestinationRule = (
  action: PendingLibraryFilesDestinationAction,
  foldersById: RehearsalLibraryFoldersById,
): FolderBrowserDestinationRule => {
  if (action.kind === 'copy') {
    return allowEveryDestination;
  }

  const { row } = action;
  const movedFolderIds = new Set(row.kind === 'folder' ? [row.folder.id] : []);

  return combineDestinationRules(
    blockMoveIntoSelection(movedFolderIds, foldersById),
    blockMoveToOrigin(getLibraryFilesRowOriginFolderId(row)),
  );
};

/**
 * A Files move or copy result as the picker reads it. A name clash keeps its
 * recovery: a copy retries under the suggested name; a move sends the user to
 * rename first, which hides the picker until the rename is done.
 */
export const toLibraryFilesPickerResult = (options: {
  action: PendingLibraryFilesDestinationAction;
  onRenameBeforeRetry: (suggestedName: string) => void;
  result: LibraryFilesOperationResult;
  retryCopy: (suggestedName: string) => Promise<FolderPickerChooseResult>;
}): FolderPickerChooseResult => {
  const { action, result } = options;

  if (result.didComplete) {
    return { status: 'done' };
  }

  const issue = {
    message: result.issue?.message ?? 'The folder could not be changed.',
    title: result.issue?.title ?? 'Could not finish',
  };
  const recovery = result.issue?.recovery;

  if (
    recovery?.kind === 'retry-copy-with-suggested-name' &&
    action.kind === 'copy' &&
    action.row.kind !== 'folder'
  ) {
    return {
      issue,
      recovery: {
        label: recovery.label,
        run: () => options.retryCopy(recovery.suggestedName),
      },
      status: 'issue',
    };
  }

  if (recovery?.kind === 'rename-before-retry' && action.kind === 'move') {
    return {
      issue,
      recovery: {
        label: recovery.label,
        // The rename dialog takes over; the issue stays for when it returns.
        run: async () => {
          options.onRenameBeforeRetry(recovery.suggestedName);
          return { issue, status: 'issue' };
        },
      },
      status: 'issue',
    };
  }

  return { issue, status: 'issue' };
};
