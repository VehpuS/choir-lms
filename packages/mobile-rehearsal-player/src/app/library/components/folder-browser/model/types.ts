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
