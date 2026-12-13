import type { FolderBrowserSearchScope } from '../use-folder-browser';

/**
 * What "everywhere" means for a source, as it reads after `Search`: `all of
 * Drive`, `the whole library`.
 */
export type FolderBrowserSearchCopyOptions = {
  everywhereLabel: string;
  /** The folder a folder search runs in; undefined at a root, where it is everywhere. */
  folderName: string | undefined;
};

const isFolderScoped = (
  scope: FolderBrowserSearchScope,
  folderName: string | undefined,
): folderName is string => scope === 'folder' && folderName !== undefined;

export const describeFolderBrowserSearchPlaceholder = (
  scope: FolderBrowserSearchScope,
  { everywhereLabel, folderName }: FolderBrowserSearchCopyOptions,
): string =>
  isFolderScoped(scope, folderName)
    ? `Search in ${folderName}`
    : `Search ${everywhereLabel}`;

/** The scope menu's two choices, shown only inside a folder. */
export const describeFolderBrowserSearchScopes = ({
  everywhereLabel,
  folderName,
}: FolderBrowserSearchCopyOptions): Record<
  FolderBrowserSearchScope,
  string
> => ({
  everywhere: `Search ${everywhereLabel}`,
  folder: `Search in ${folderName ?? 'this folder'}`,
});

/** The line above search results, saying what was searched. */
export const describeFolderBrowserResultsLine = (
  query: string,
  scope: FolderBrowserSearchScope,
  { everywhereLabel, folderName }: FolderBrowserSearchCopyOptions,
): string => {
  const where = isFolderScoped(scope, folderName)
    ? `${folderName} and its subfolders`
    : everywhereLabel;

  return `Results for “${query.trim()}” in ${where}`;
};

export const FOLDER_BROWSER_INCOMPLETE_SEARCH_MESSAGE =
  'Some folders could not be searched, so results may be missing. Search again to retry.';
export const FOLDER_BROWSER_EMPTY_SEARCH_MESSAGE = 'Nothing matches that name.';
