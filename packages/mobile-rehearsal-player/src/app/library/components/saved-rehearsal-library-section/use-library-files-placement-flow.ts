import { useState } from 'react';

import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import type {
  LibraryFilesIssue,
  LibraryFilesOperationResult,
} from '../../saved-rehearsal-library/library-files-operation-helpers';
import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import {
  planFilesRename,
  type TrackRenameCopiesChoice,
} from '../../saved-rehearsal-library/track-rename-model';
import {
  trackRenameChoiceStore,
  useTrackRenameCopiesChoice,
} from '../../saved-rehearsal-library/track-rename-choice-store';
import {
  applySuggestedNameToRow,
  isSameRow,
  placeFilesRow,
  renameFilesRow,
} from './files-row-identity';
import type { FolderBrowserLocation } from '../folder-browser/model/navigation';
import type { PendingLibraryFilesDestinationAction } from './library-files-destination-picker-model';
import {
  createLibraryFilesDestinationSuccessFeedback,
  createLibraryFilesRenameSuccessFeedback,
  type LibraryFilesSuccessFeedback,
} from './library-files-success-feedback';

// The state and submit handlers behind a Files row's `Copy` / `Move` destination
// picker and its rename dialog; the two interlock (a name clash in the picker
// sends the user to rename before retrying).
export const useLibraryFilesPlacementFlow = ({
  files,
  onShowSuccessFeedback,
}: {
  files: UseLibraryFilesResult;
  onShowSuccessFeedback?: (feedback: LibraryFilesSuccessFeedback) => void;
}) => {
  const [isFileActionMutating, setIsFileActionMutating] = useState(false);
  const [pendingDestinationAction, setPendingDestinationAction] =
    useState<PendingLibraryFilesDestinationAction | null>(null);
  // The folder last chosen, so the picker reopens there after a rename.
  const [destinationPickerPath, setDestinationPickerPath] = useState<
    readonly FolderBrowserLocation[] | null
  >(null);
  const [pendingRenameRow, setPendingRenameRow] =
    useState<LibraryFilesRow | null>(null);
  const [renameDraftName, setRenameDraftName] = useState('');
  const [renameIssue, setRenameIssue] = useState<LibraryFilesIssue | null>(
    null,
  );
  // The new name waiting on "rename all copies, or just this one?".
  const [pendingCopiesChoiceName, setPendingCopiesChoiceName] = useState<
    string | null
  >(null);
  const rememberedCopiesChoice = useTrackRenameCopiesChoice();

  const clearRenameIssue = () => {
    setRenameIssue(null);
    files.clearIssue();
  };

  /**
   * Moves or copies the pending row into a folder. On success it opens that
   * folder in Files and says so; on a failure it hands the issue back to the
   * picker, which shows it with its recovery.
   */
  const submitDestination = async (
    path: readonly FolderBrowserLocation[],
    visibleName?: string,
  ): Promise<LibraryFilesOperationResult> => {
    const folder = path[path.length - 1];

    if (!pendingDestinationAction || !folder) {
      return { didComplete: false, issue: null };
    }

    setDestinationPickerPath(path);
    setIsFileActionMutating(true);

    const row = pendingDestinationAction.row;
    const result = await placeFilesRow({
      action: pendingDestinationAction,
      files,
      folderId: folder.id,
      visibleName,
    });

    setIsFileActionMutating(false);
    files.clearIssue();

    if (result.didComplete) {
      setPendingDestinationAction(null);
      setDestinationPickerPath(null);
      files.openFolder(folder.id);
      onShowSuccessFeedback?.(
        createLibraryFilesDestinationSuccessFeedback({
          destinationFolderName: folder.name,
          kind: pendingDestinationAction.kind,
          row,
        }),
      );
    }

    return result;
  };

  const closeDestinationPicker = () => {
    if (isFileActionMutating) {
      return;
    }

    setPendingDestinationAction(null);
    setDestinationPickerPath(null);
  };

  const runRename = (
    row: LibraryFilesRow,
    nextDraftName: string,
    plan: 'copy-only' | 'track-and-copies',
  ) => {
    clearRenameIssue();
    setPendingCopiesChoiceName(null);
    setIsFileActionMutating(true);

    void (async () => {
      const result =
        plan === 'track-and-copies' && row.kind === 'track'
          ? await files.renameTrack({
              copies: 'all',
              name: nextDraftName,
              parentFolderId: row.fileLink.parentFolderId,
              sourceId: row.source.id,
            })
          : await renameFilesRow({ files, name: nextDraftName, row });

      setIsFileActionMutating(false);

      if (result.didComplete) {
        const nextName = result.name ?? nextDraftName.trim();

        setPendingRenameRow(null);
        setRenameDraftName('');
        setPendingDestinationAction((currentValue) => {
          if (!currentValue || !isSameRow(currentValue.row, row)) {
            return currentValue;
          }

          return {
            ...currentValue,
            row: applySuggestedNameToRow(currentValue.row, nextName),
          };
        });
        clearRenameIssue();
        onShowSuccessFeedback?.(
          createLibraryFilesRenameSuccessFeedback({
            nextName,
            previousName: row.label,
          }),
        );

        return;
      }

      setRenameIssue(result.issue);
      files.clearIssue();
    })();
  };

  const handleSubmitRename = (suggestedName?: string) => {
    if (!pendingRenameRow) {
      return;
    }

    const nextDraftName = suggestedName ?? renameDraftName;
    const plan = planFilesRename({
      fileLinks: files.fileLinks,
      remembered: rememberedCopiesChoice,
      row: pendingRenameRow,
    });

    if (plan === 'ask') {
      clearRenameIssue();
      setPendingCopiesChoiceName(nextDraftName);
      return;
    }

    runRename(pendingRenameRow, nextDraftName, plan);
  };

  const handleChooseCopies = (
    choice: TrackRenameCopiesChoice,
    remember: boolean,
  ) => {
    if (!pendingRenameRow || pendingCopiesChoiceName === null) {
      return;
    }

    if (remember) {
      void trackRenameChoiceStore.set(choice);
    }

    runRename(
      pendingRenameRow,
      pendingCopiesChoiceName,
      choice === 'all' ? 'track-and-copies' : 'copy-only',
    );
  };

  return {
    clearRenameIssue,
    closeDestinationPicker,
    destinationPickerPath,
    submitDestination,
    clearCopiesChoice() {
      setPendingCopiesChoiceName(null);
    },
    handleChooseCopies,
    handleSubmitRename,
    isFileActionMutating,
    pendingCopiesChoiceName,
    pendingDestinationAction,
    pendingRenameRow,
    renameDraftName,
    renameIssue,
    setPendingDestinationAction,
    setPendingRenameRow,
    setRenameDraftName,
  };
};
