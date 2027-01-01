import type {
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import {
  AsyncStoragePracticeRepository,
  resolveRehearsalLibraryCopyVisibleName,
} from '@org/audio-library-runtime';
import type { Dispatch, SetStateAction } from 'react';

import { getCompositesSnapshot } from '../composite/store/composite-store-instance';
import { getSavedSheetMusicSnapshot } from '../sheet-music/saved/saved-sheet-music-store-instance';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../storage/local-library-storage';
import { createLibraryFolder } from './create-library-folder';
import type { LibraryFilesExplorerState } from './library-files-model';
import {
  createLibraryFilesImpactReaders,
  createLibraryFilesIssue,
  createUniqueNodeId,
  type LibraryFilesEntityRefreshCallbacks,
  type LibraryFilesIssue,
  type LibraryFilesNamedEntities,
  type LibraryFilesOperationResult,
  resolveLibraryFilesSuggestedName,
  type UseLibraryFilesOptions,
} from './library-files-operation-helpers';
import { createLibraryFilesDeleteOperations } from './library-files-delete-operations';
import { createLibraryFilesMoveOperations } from './library-files-move-operations';
import { createLibraryFilesRenameOperations } from './library-files-rename-operations';
import { getTrackRemoveFromLibraryImpact } from './library-files-removal-impact';

type LibraryFilesOperationsOptions = {
  explorer: LibraryFilesExplorerState | null;
  options: UseLibraryFilesOptions & LibraryFilesEntityRefreshCallbacks;
  practiceRepository: AsyncStoragePracticeRepository;
  setCurrentFolderId: Dispatch<SetStateAction<string | null>>;
  setIssue: Dispatch<SetStateAction<LibraryFilesIssue | null>>;
  setTree: Dispatch<SetStateAction<RehearsalLibraryFileTree | null>>;
  tree: RehearsalLibraryFileTree | null;
};

export const createLibraryFilesOperations = ({
  explorer,
  options,
  practiceRepository,
  setCurrentFolderId,
  setIssue,
  setTree,
  tree,
}: LibraryFilesOperationsOptions) => {
  const entityCollections = {
    savedLoops: options.savedLoops,
    savedComposites: getCompositesSnapshot(),
    savedPlaylists: options.savedPlaylists,
    savedSheetMusic: getSavedSheetMusicSnapshot(),
    savedSources: options.savedSources,
  } satisfies LibraryFilesNamedEntities;

  const buildSuggestedName = (parentFolderId: string, targetName: string) => {
    if (!tree) {
      return null;
    }

    return resolveLibraryFilesSuggestedName({
      entityCollections,
      parentFolderId,
      targetName,
      tree,
    });
  };

  const setOperationIssue = (
    title: string,
    message: string,
    error: unknown,
  ) => {
    setIssue(
      createLibraryFilesIssue({
        error,
        fallbackMessage: message,
        fallbackTitle: title,
      }),
    );
  };

  return {
    ...createLibraryFilesImpactReaders(tree),
    ...createLibraryFilesRenameOperations({
      entityCollections,
      options,
      practiceRepository,
      setIssue,
      setTree,
      tree,
    }),
    getTrackRemoveFromLibraryImpact(sourceId: string) {
      return getTrackRemoveFromLibraryImpact(
        tree,
        options,
        sourceId,
        getCompositesSnapshot(),
      );
    },
    /**
     * Creates a folder in the folder Files shows, or in `parentFolderId` (a
     * folder picker's `New folder`), and reports the new folder's id.
     */
    async createFolder(
      name: string,
      createOptions: { parentFolderId?: string } = {},
    ): Promise<LibraryFilesOperationResult & { createdFolderId?: string }> {
      if (!tree) {
        return {
          didComplete: false,
          issue: null,
        };
      }

      const result = await createLibraryFolder({
        entityCollections,
        name,
        ownerId: LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
        parentFolderId:
          createOptions.parentFolderId ??
          explorer?.currentFolder.id ??
          tree.rootFolderId,
        repository: practiceRepository,
        tree,
      });

      if (result.status === 'failed') {
        setIssue(result.issue);
        return { didComplete: false, issue: result.issue };
      }

      setTree(result.tree);
      setIssue(null);
      return {
        createdFolderId: result.folderId,
        didComplete: true,
        issue: null,
      };
    },
    async createFileLinkCopy(optionsForCopy: {
      destinationFolderId: string;
      fileLink: RehearsalLibraryFileLinkNode;
      sourceName: string;
      visibleName?: string;
    }) {
      if (!tree) {
        return {
          didComplete: false,
          issue: null,
        };
      }

      try {
        const visibleName =
          optionsForCopy.visibleName ??
          resolveRehearsalLibraryCopyVisibleName({
            entityCollections: {
              composites: [...getCompositesSnapshot()],
              loops: options.savedLoops,
              playlists: options.savedPlaylists,
              sheetMusic: [...getSavedSheetMusicSnapshot()],
              sources: options.savedSources,
            },
            parentFolderId: optionsForCopy.destinationFolderId,
            sourceName: optionsForCopy.sourceName,
            tree,
          });
        const nextTree = await practiceRepository.saveLibraryFileLink(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          {
            entityId: optionsForCopy.fileLink.entityId,
            entityKind: optionsForCopy.fileLink.entityKind,
            id: createUniqueNodeId(
              `file-link:${optionsForCopy.fileLink.entityKind}:${optionsForCopy.fileLink.entityId}:copy`,
            ),
            parentFolderId: optionsForCopy.destinationFolderId,
            visibleName,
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
          fallbackMessage: `The item "${optionsForCopy.sourceName}" could not be copied to the selected folder.`,
          fallbackTitle: 'Could not create copy',
          recovery(conflictingName) {
            const suggestedName = buildSuggestedName(
              optionsForCopy.destinationFolderId,
              conflictingName,
            );

            return suggestedName
              ? {
                  kind: 'retry-copy-with-suggested-name' as const,
                  label: `Keep both as "${suggestedName}"`,
                  suggestedName,
                }
              : undefined;
          },
        });

        setIssue(issue);
        return {
          didComplete: false,
          issue,
        };
      }
    },
    ...createLibraryFilesDeleteOperations({
      options,
      practiceRepository,
      setCurrentFolderId,
      setIssue,
      setOperationIssue,
      setTree,
      tree,
    }),
    ...createLibraryFilesMoveOperations({
      buildSuggestedName,
      practiceRepository,
      setIssue,
      setTree,
    }),
  };
};
