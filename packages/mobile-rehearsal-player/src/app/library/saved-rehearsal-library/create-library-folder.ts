import type { RehearsalLibraryFileTree } from '@org/audio-library-models';
import type { PracticeRepository } from '@org/audio-library-runtime';

import {
  createLibraryFilesIssue,
  createUniqueNodeId,
  resolveLibraryFilesSuggestedName,
  type LibraryFilesIssue,
  type LibraryFilesNamedEntities,
} from './library-files-operation-helpers';

export type CreateLibraryFolderResult =
  | { status: 'created'; folderId: string; tree: RehearsalLibraryFileTree }
  | { status: 'failed'; issue: LibraryFilesIssue };

/**
 * Makes a library folder and returns the tree with it. A name already used in
 * the parent comes back as an issue with a name to use instead. Files and the
 * bundle imports both create folders here, so they agree on names and copy.
 */
export const createLibraryFolder = async (options: {
  entityCollections: LibraryFilesNamedEntities;
  name: string;
  ownerId: string;
  parentFolderId: string;
  repository: Pick<PracticeRepository, 'saveLibraryFolderNode'>;
  /** The tree the name is checked against for a suggestion. */
  tree: RehearsalLibraryFileTree;
}): Promise<CreateLibraryFolderResult> => {
  const { entityCollections, ownerId, parentFolderId, repository } = options;
  const name = options.name.trim();

  if (!name) {
    return {
      issue: {
        message: 'Enter a folder name.',
        title: 'Folder name required',
      },
      status: 'failed',
    };
  }

  const folderId = createUniqueNodeId('folder');

  try {
    const tree = await repository.saveLibraryFolderNode(ownerId, {
      createdAt: new Date().toISOString(),
      id: folderId,
      name,
      parentFolderId,
    });

    return { folderId, status: 'created', tree };
  } catch (error) {
    return {
      issue: createLibraryFilesIssue({
        error,
        fallbackMessage: `The folder "${name}" could not be created in the current library files location.`,
        fallbackTitle: 'Could not create folder',
        recovery(conflictingName) {
          const suggestedName = resolveLibraryFilesSuggestedName({
            entityCollections,
            parentFolderId,
            targetName: conflictingName,
            tree: options.tree,
          });

          return {
            kind: 'use-suggested-name',
            label: `Use "${suggestedName}"`,
            suggestedName,
          };
        },
      }),
      status: 'failed',
    };
  }
};
