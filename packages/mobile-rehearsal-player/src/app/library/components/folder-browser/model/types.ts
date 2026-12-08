import type { FolderBrowserLocation } from './navigation';

/** One row of a folder listing or search result (design Decision 1). */
export type FolderBrowserEntry<Item> =
  | { kind: 'folder'; id: string; name: string; meta?: string[] }
  | { kind: 'item'; id: string; name: string; item: Item; meta?: string[] };

/** Why a listing failed, which decides between `Reconnect Drive` and `Try again`. */
export type FolderBrowserFailure = 'needs-drive-access' | 'unavailable';

/**
 * What the browser lists in each mode. `pick-folder` lists folders, with items
 * hidden or shown dimmed for context; `pick-item` lists folders and only the
 * items the caller can use (the rest are hidden, and the caller says so).
 */
export type FolderBrowserListingMode<Item> =
  | { kind: 'browse' }
  | { kind: 'pick-folder'; showItems?: 'dimmed' | 'hidden' }
  | { kind: 'pick-item'; isListed: (item: Item) => boolean };

/** A page of a folder's listing; `nextToken` is set while more pages remain. */
export type FolderBrowserPage<Item> = {
  entries: FolderBrowserEntry<Item>[];
  nextToken?: string;
};

export type FolderBrowserSearchResult<Item> = {
  entries: FolderBrowserEntry<Item>[];
  /** Some folders could not be searched, so results may be missing. */
  isIncomplete: boolean;
};

/** A folder name clash or other refusal, with a name to try instead when there is one. */
export type FolderBrowserCreateFolderIssue = {
  message: string;
  suggestedName?: string;
  title: string;
};

export type FolderBrowserCreateFolderResult =
  | { status: 'created'; location: FolderBrowserLocation }
  | { status: 'failed'; issue: FolderBrowserCreateFolderIssue };

/**
 * A tree the folder browser can show (design Decision 1): the library or
 * Google Drive. Folders are listed by location; search and folder creation are
 * optional and turn their controls on.
 */
export type FolderBrowserSource<Item> = {
  /** One root (the library) or several (My Drive and Shared with me). */
  roots: readonly [FolderBrowserLocation, ...FolderBrowserLocation[]];
  /**
   * A page of a folder. A source that reads a whole folder in one call (Drive
   * pages internally) may report the rows read so far through `onProgress`,
   * so the first rows show before the last page arrives.
   */
  list(
    folder: FolderBrowserLocation,
    page: {
      onProgress?: (entries: FolderBrowserEntry<Item>[]) => void;
      signal: AbortSignal;
      token?: string;
    },
  ): Promise<FolderBrowserPage<Item>>;
  search?(
    query: string,
    scope: FolderBrowserLocation | 'everywhere',
    signal: AbortSignal,
    onProgress?: (entries: FolderBrowserEntry<Item>[]) => void,
  ): Promise<FolderBrowserSearchResult<Item>>;
  /** A folder's path from its root, to reopen it; empty when unknown. */
  pathTo(folderId: string): Promise<FolderBrowserLocation[]>;
  createFolder?(
    parent: FolderBrowserLocation,
    name: string,
  ): Promise<FolderBrowserCreateFolderResult>;
  /** Where `New folder` is offered, when not everywhere (Drive's shared root). */
  canCreateFolderIn?(folder: FolderBrowserLocation): boolean;
  classifyFailure(error: unknown): FolderBrowserFailure;
};
