import {
  normalizeSheetMusicLabel,
  type RehearsalLibraryFileLinkNode,
  type RehearsalLibraryFileTree,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';
import {
  reserveSheetMusicName,
  type AsyncStoragePracticeRepository,
  type TrackRenameCopies,
} from '@org/audio-library-runtime';
import { omit } from 'es-toolkit';
import type { Dispatch, SetStateAction } from 'react';

import { getSavedSheetMusicStore } from '../sheet-music/saved/saved-sheet-music-store-instance';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../storage/local-library-storage';
import {
  createLibraryFilesIssue,
  resolveLibraryFilesSuggestedName,
  type LibraryFilesEntityRefreshCallbacks,
  type LibraryFilesIssue,
  type LibraryFilesOperationResult,
  type LibraryFilesNamedEntities,
} from './library-files-operation-helpers';

type LibraryFilesRenameOperationsOptions = {
  entityCollections: LibraryFilesNamedEntities;
  options: Partial<LibraryFilesEntityRefreshCallbacks>;
  practiceRepository: AsyncStoragePracticeRepository;
  setIssue: Dispatch<SetStateAction<LibraryFilesIssue | null>>;
  setTree: Dispatch<SetStateAction<RehearsalLibraryFileTree | null>>;
  tree: RehearsalLibraryFileTree | null;
};

export const createLibraryFilesRenameOperations = ({
  entityCollections,
  options,
  practiceRepository,
  setIssue,
  setTree,
  tree,
}: LibraryFilesRenameOperationsOptions) => {
  const buildSuggestedNameRecovery = (optionsForRecovery: {
    parentFolderId: string | null;
    targetName: string;
  }) => {
    if (!tree || !optionsForRecovery.parentFolderId) {
      return undefined;
    }

    const suggestedName = resolveLibraryFilesSuggestedName({
      entityCollections,
      parentFolderId: optionsForRecovery.parentFolderId,
      targetName: optionsForRecovery.targetName,
      tree,
    });

    return {
      kind: 'use-suggested-name' as const,
      label: `Use "${suggestedName}"`,
      suggestedName,
    };
  };

  /**
   * Saved sheet music has one name everywhere, so once the folders have room
   * for it the record takes the name and the link goes back to following it.
   */
  const renameSheetMusic = async (
    fileLink: RehearsalLibraryFileLinkNode,
    label: string,
  ) => {
    await reserveSheetMusicName(
      practiceRepository,
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      fileLink,
      label,
    );

    await getSavedSheetMusicStore().change(fileLink.entityId, { label });

    return practiceRepository.saveLibraryFileLink(
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      omit(fileLink, ['visibleName']),
    );
  };

  return {
    /**
     * Renames the track entry, and the copies that follow it (see
     * `TrackRenameCopies`), as one change. `parentFolderId` is the folder of
     * the copy the user renamed, for the suggested name after a clash.
     */
    async renameTrack(optionsForRename: {
      copies: TrackRenameCopies;
      name: string;
      parentFolderId?: string;
      sourceId: string;
    }): Promise<LibraryFilesOperationResult> {
      const trimmedName = optionsForRename.name.trim();

      if (!trimmedName) {
        const issue = {
          message: 'Enter a track name.',
          title: 'Track name required',
        } satisfies LibraryFilesIssue;

        setIssue(issue);
        return { didComplete: false, issue };
      }

      try {
        const result = await practiceRepository.renameTrack(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          { ...optionsForRename, name: trimmedName },
        );

        setTree(result.tree);
        setIssue(null);
        await options.refreshSavedSources?.();
        return { didComplete: true, issue: null };
      } catch (error) {
        const issue = createLibraryFilesIssue({
          error,
          fallbackMessage: `The track could not be renamed to "${trimmedName}".`,
          fallbackTitle: 'Could not rename track',
          recovery(conflictingName) {
            return buildSuggestedNameRecovery({
              parentFolderId: optionsForRename.parentFolderId ?? null,
              targetName: conflictingName,
            });
          },
        });

        setIssue(issue);
        return { didComplete: false, issue };
      }
    },
    async renameFileLink(optionsForRename: {
      fileLink: RehearsalLibraryFileLinkNode;
      name: string;
    }): Promise<LibraryFilesOperationResult> {
      const { fileLink } = optionsForRename;
      const isSheetMusic = fileLink.entityKind === 'sheet-music';
      // A score's name is kept in its record's form, so that form is what the
      // folders are checked for and what the user is told.
      const trimmedName = isSheetMusic
        ? normalizeSheetMusicLabel(optionsForRename.name)
        : optionsForRename.name.trim();

      if (!trimmedName) {
        const issue = {
          message: 'Enter a file name.',
          title: 'File name required',
        } satisfies LibraryFilesIssue;

        setIssue(issue);
        return {
          didComplete: false,
          issue,
        };
      }

      try {
        // Saving the name on the link refuses one the folder already has.
        const nextTree = isSheetMusic
          ? await renameSheetMusic(fileLink, trimmedName)
          : await practiceRepository.saveLibraryFileLink(
              LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
              { ...fileLink, visibleName: trimmedName },
            );

        setTree(nextTree);
        setIssue(null);
        return {
          didComplete: true,
          issue: null,
          name: trimmedName,
        };
      } catch (error) {
        const issue = createLibraryFilesIssue({
          error,
          fallbackMessage: `The library files item could not be renamed to "${trimmedName}".`,
          fallbackTitle: 'Could not rename item',
          recovery(conflictingName) {
            return buildSuggestedNameRecovery({
              parentFolderId: fileLink.parentFolderId,
              targetName: conflictingName,
            });
          },
        });

        setIssue(issue);
        return {
          didComplete: false,
          issue,
        };
      }
    },
    async renameFolder(optionsForRename: {
      folder: RehearsalLibraryFolderNode;
      name: string;
    }): Promise<LibraryFilesOperationResult> {
      const trimmedName = optionsForRename.name.trim();

      if (!trimmedName) {
        const issue = {
          message: 'Enter a folder name.',
          title: 'Folder name required',
        } satisfies LibraryFilesIssue;

        setIssue(issue);
        return {
          didComplete: false,
          issue,
        };
      }

      try {
        const nextTree = await practiceRepository.saveLibraryFolderNode(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          {
            ...optionsForRename.folder,
            name: trimmedName,
          },
        );

        setTree(nextTree);
        setIssue(null);
        return {
          didComplete: true,
          issue: null,
        };
      } catch (error) {
        const issue = createLibraryFilesIssue({
          error,
          fallbackMessage: `The library files folder could not be renamed to "${trimmedName}".`,
          fallbackTitle: 'Could not rename folder',
          recovery(conflictingName) {
            return buildSuggestedNameRecovery({
              parentFolderId: optionsForRename.folder.parentFolderId,
              targetName: conflictingName,
            });
          },
        });

        setIssue(issue);
        return {
          didComplete: false,
          issue,
        };
      }
    },
  };
};
