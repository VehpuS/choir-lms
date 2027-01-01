import type {
  RehearsalLibraryEntityKind,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import { AsyncStoragePracticeRepository } from '@org/audio-library-runtime';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  getCompositeStore,
  useComposites,
} from '../composite/store/composite-store-instance';
import {
  getSavedSheetMusicStore,
  useSavedSheetMusic,
} from '../sheet-music/saved/saved-sheet-music-store-instance';
import {
  LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
  verifyLocalLibraryStorage,
} from '../storage/local-library-storage';
import {
  buildLibraryFilesExplorerState,
  buildLibraryFolderPathLabel,
  type LibraryFilesSearchOptions,
} from './library-files-model';
import {
  formatLibraryFilesIssue,
  type LibraryFilesEntityRefreshCallbacks,
  type LibraryFilesIssue,
  type UseLibraryFilesOptions,
} from './library-files-operation-helpers';
import { createLibraryFilesBulkNodeOperations } from './library-files-bulk-node-operations';
import { createLibraryFilesBulkOperations } from './library-files-bulk-operations';
import { createLibraryFilesOperations } from './library-files-operations';

const practiceRepository = new AsyncStoragePracticeRepository();

const STORAGE_UNAVAILABLE_ISSUE: LibraryFilesIssue = {
  message:
    'This build could not access the device storage needed for library files.',
  title: 'Library files unavailable',
};

const buildEntityCanonicalKeySegment = (options: {
  id: string;
  tags?: string[];
}) => {
  return `${options.id}:${(options.tags ?? []).join(',')}`;
};

// Includes each entity's tags, not just its id, so this key changes on a
// tags-only edit too. It gates the `refresh()` effect below that re-fetches
// the Files tree from storage — if it only tracked ids, a tags-only save
// would never re-fire that effect, leaving stale-looking Files data behind.
export const buildCanonicalIdsKey = (options: UseLibraryFilesOptions) => {
  return [
    options.savedSources.map(buildEntityCanonicalKeySegment).join('|'),
    options.savedLoops.map(buildEntityCanonicalKeySegment).join('|'),
    options.savedPlaylists.map(buildEntityCanonicalKeySegment).join('|'),
  ].join('::');
};

export type UseLibraryFilesResult = ReturnType<typeof useLibraryFiles>;

export const useLibraryFiles = (
  options: UseLibraryFilesOptions & LibraryFilesEntityRefreshCallbacks,
) => {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [issue, setIssue] = useState<LibraryFilesIssue | null>(null);
  const [pendingDriveImportFolderId, setPendingDriveImportFolderId] = useState<
    string | null
  >(null);
  const pendingDriveImportFolderIdRef = useRef<string | null>(null);
  const [tree, setTree] = useState<RehearsalLibraryFileTree | null>(null);
  const composites = useComposites();
  const savedSheetMusic = useSavedSheetMusic();
  // A composite or a score created or deleted changes the tree (its file
  // link), so their ids join the key that re-reads the tree from storage.
  const canonicalIdsKey = useMemo(() => {
    return [
      buildCanonicalIdsKey(options),
      composites.map(({ id }) => id).join('|'),
      savedSheetMusic.map(({ id }) => id).join('|'),
    ].join('::');
  }, [composites, options, savedSheetMusic]);

  const refresh = async () => {
    const storageReady = await verifyLocalLibraryStorage();

    if (!storageReady) {
      setIssue(STORAGE_UNAVAILABLE_ISSUE);
      setIsLoading(false);
      return null;
    }

    try {
      const nextTree = await practiceRepository.listLibraryFileTree(
        LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      );

      setTree(nextTree);
      setIssue(null);
      setIsLoading(false);
      setCurrentFolderId((currentValue) => {
        if (!currentValue) {
          return nextTree.rootFolderId;
        }

        return nextTree.folders.some((folder) => folder.id === currentValue)
          ? currentValue
          : nextTree.rootFolderId;
      });

      return nextTree;
    } catch (error) {
      setIssue(
        formatLibraryFilesIssue(
          'Could not load library files',
          'The library files explorer could not load the current file tree.',
          error,
        ),
      );
      setIsLoading(false);
      return null;
    }
  };

  useEffect(() => {
    void refresh();
  }, [canonicalIdsKey]);

  // A Files delete can remove composites and saved sheet music behind their
  // stores' backs (a folder, or the last link); each store notices on its next
  // read, and the composites' one drops their prepared stems.
  useEffect(() => {
    if (tree) {
      void getCompositeStore()
        .refresh()
        .catch(() => undefined);
      void getSavedSheetMusicStore()
        .refresh()
        .catch(() => undefined);
    }
  }, [tree]);

  const resolveExplorerState = (searchOptions?: LibraryFilesSearchOptions) => {
    if (!tree) {
      return null;
    }

    return buildLibraryFilesExplorerState({
      currentFolderId: currentFolderId ?? tree.rootFolderId,
      savedComposites: composites,
      savedLoops: options.savedLoops,
      savedPlaylists: options.savedPlaylists,
      savedSheetMusic,
      savedSources: options.savedSources,
      searchOptions,
      tree,
    });
  };

  const explorer = useMemo(() => {
    return resolveExplorerState();
  }, [composites, currentFolderId, options, savedSheetMusic, tree]);

  const destinationFolders = useMemo(() => {
    if (!tree) {
      return [];
    }

    const foldersById = new Map(
      tree.folders.map((folder) => {
        return [folder.id, folder] as const;
      }),
    );

    return tree.folders.map((folder) => {
      return {
        folder,
        label: buildLibraryFolderPathLabel(foldersById, folder),
      };
    });
  }, [tree]);

  const operations = createLibraryFilesOperations({
    explorer,
    options,
    practiceRepository,
    setCurrentFolderId,
    setIssue,
    setTree,
    tree,
  });

  const stageDriveImportFolder = (folderId: string | null) => {
    pendingDriveImportFolderIdRef.current = folderId;
    setPendingDriveImportFolderId(folderId);
  };

  const bulk = {
    ...createLibraryFilesBulkOperations({
      options,
      practiceRepository,
      setIssue,
      setTree,
      tree,
    }),
    ...createLibraryFilesBulkNodeOperations({
      practiceRepository,
      refreshAllEntities: async () => {
        await Promise.all([
          options.refreshSavedSources(),
          options.refreshSavedLoops(),
          options.refreshSavedPlaylists(),
        ]);
      },
      setIssue,
      setTree,
      tree,
    }),
  };

  return {
    bulk,
    clearIssue() {
      setIssue(null);
    },
    clearPendingDriveImportFolderId() {
      pendingDriveImportFolderIdRef.current = null;
      setPendingDriveImportFolderId(null);
    },
    consumePendingDriveImportFolderId() {
      const stagedFolderId = pendingDriveImportFolderIdRef.current;

      pendingDriveImportFolderIdRef.current = null;
      setPendingDriveImportFolderId(null);

      return stagedFolderId;
    },
    getPendingDriveImportFolderId: () => pendingDriveImportFolderIdRef.current,
    createFileLinkCopy: operations.createFileLinkCopy,
    createFolder: operations.createFolder,
    deleteFileLink: operations.deleteFileLink,
    deleteFolder: operations.deleteFolder,
    destinationFolders,
    explorer,
    fileLinks: tree?.fileLinks ?? [],
    folders: tree?.folders ?? [],
    resolveExplorerState,
    getFileLinkDeleteImpact: operations.getFileLinkDeleteImpact,
    getFolderDeleteImpact: operations.getFolderDeleteImpact,
    getTrackRemoveFromLibraryImpact: operations.getTrackRemoveFromLibraryImpact,
    goToFolder(folderId: string) {
      setCurrentFolderId(folderId);
    },
    goToParentFolder() {
      const parentFolderId = explorer?.currentFolder.parentFolderId;

      if (!parentFolderId) {
        return;
      }

      setCurrentFolderId(parentFolderId);
    },
    isLoading,
    issue,
    async linkEntityToCurrentFolder(
      entityKind: RehearsalLibraryEntityKind,
      entityId: string,
    ) {
      const parentFolderId = explorer?.currentFolder.id ?? tree?.rootFolderId;

      if (!parentFolderId) {
        return false;
      }

      return operations.linkEntityToFolder({
        entityId,
        entityKind,
        parentFolderId,
      });
    },
    linkEntityToFolder: operations.linkEntityToFolder,
    moveFileLink: operations.moveFileLink,
    moveFolder: operations.moveFolder,
    openFolder(folderId: string) {
      setCurrentFolderId(folderId);
    },
    pendingDriveImportFolderId,
    refresh,
    rootFolderId: tree?.rootFolderId ?? null,
    renameFileLink: operations.renameFileLink,
    renameTrack: operations.renameTrack,
    renameFolder: operations.renameFolder,
    saveFolderTags: operations.saveFolderTags,
    tree,
    stageDriveImportForCurrentFolder() {
      stageDriveImportFolder(
        explorer?.currentFolder.id ?? tree?.rootFolderId ?? null,
      );
    },
    /** Saves from Add go into this folder (`Show in Add` from a Files row). */
    stageDriveImportForFolder(folderId: string) {
      stageDriveImportFolder(folderId);
    },
  };
};
