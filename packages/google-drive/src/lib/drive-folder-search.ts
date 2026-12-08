import {
  mapDriveFileToFolder,
  sortByName,
  type DriveBrowseLocation,
  type DriveFolder,
} from './drive-discovery-models';
import { createDriveSearchQuery } from './drive-file-queries';
import { walkFolderTree } from './drive-folder-descendants';
import { requestAllDriveFilesWithFallback } from './drive-files-client';
import {
  createDrivePathResolutionCache,
  resolveDriveFilePaths,
  type DriveResolvedPath,
} from './drive-path-resolver';
import type { DriveFileMetadata } from './google-drive-core';

export type DriveFolderSearchListing = {
  folders: DriveFolder[];
  /** True when some folders could not be searched, so matches may be missing. */
  isIncomplete?: boolean;
};

/**
 * Searches folders by name, to the end, for a folder picker. Each match
 * carries its path from its root (`path`, `locationLabel`), so the picker can
 * open it where it lives and say where that is. With a folder `location` the
 * search covers that folder and every folder under it, batch by batch; with a
 * root it covers My Drive or what is shared with the user; without one, both.
 * `onProgress` reports the matches found so far, paths resolved, after every
 * page.
 */
export const searchDriveFolders = async (options: {
  accessToken: string;
  location?: DriveBrowseLocation;
  onProgress?: (listing: DriveFolderSearchListing) => void;
  query: string;
  signal?: AbortSignal;
}): Promise<DriveFolderSearchListing> => {
  const query = options.query.trim();

  if (!query) {
    return { folders: [] };
  }

  const pathCache = createDrivePathResolutionCache();
  const found = new Map<string, DriveFileMetadata>();
  const paths = new Map<string, DriveResolvedPath>();
  const snapshot = () => toListing(found, paths, options.location);
  const searchQuery = (driveQuery: string) =>
    requestAllDriveFilesWithFallback({
      accessToken: options.accessToken,
      includeSharedDrives: true,
      onPage: async ({ files }) => {
        const resolved = await resolveDriveFilePaths({
          accessToken: options.accessToken,
          cache: pathCache,
          files,
          signal: options.signal,
        });

        for (const file of files) {
          found.set(file.id, file);
        }

        for (const [fileId, path] of resolved) {
          paths.set(fileId, path);
        }

        options.onProgress?.(snapshot());
      },
      query: driveQuery,
      signal: options.signal,
    });

  if (options.location?.kind !== 'folder') {
    await searchQuery(
      createDriveSearchQuery(query, options.location, [], 'folder'),
    );

    return snapshot();
  }

  const { location } = options;
  const walk = await walkFolderTree({
    accessToken: options.accessToken,
    rootFolderId: location.id,
    signal: options.signal,
    visit: async (folderIds) => {
      await searchQuery(
        createDriveSearchQuery(query, location, folderIds, 'folder'),
      );
    },
  });

  return walk.isIncomplete ? { ...snapshot(), isIncomplete: true } : snapshot();
};

const toListing = (
  found: ReadonlyMap<string, DriveFileMetadata>,
  paths: ReadonlyMap<string, DriveResolvedPath>,
  location: DriveBrowseLocation | undefined,
): DriveFolderSearchListing => ({
  folders: sortByName(
    [...found.values()].map((file) =>
      mapDriveFileToFolder(
        file,
        location?.rootKind ?? (file.shared ? 'shared' : 'my-drive'),
        paths.get(file.id),
      ),
    ),
  ),
});
