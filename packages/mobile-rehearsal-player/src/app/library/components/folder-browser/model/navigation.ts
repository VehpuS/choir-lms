import type { ExplorerBreadcrumbItem } from '../../explorer/model';

/**
 * A folder the browser can show. `rootId` names the root it sits under (a
 * root's own `rootId` is its `id`), so a source with several roots, such as
 * My Drive and Shared with me, knows which one is selected.
 */
export type FolderBrowserLocation = {
  id: string;
  name: string;
  rootId: string;
};

/** The folders opened so far, starting at a root; the last one is shown. */
export type FolderBrowserNavigation = {
  stack: readonly [FolderBrowserLocation, ...FolderBrowserLocation[]];
};

export type FolderBrowserNavigationAction =
  /** Opens a folder inside the one shown (a folder row). */
  | { type: 'open'; folder: Pick<FolderBrowserLocation, 'id' | 'name'> }
  /** Goes to the parent folder (the navigation bar's back). */
  | { type: 'go-back' }
  /** Goes to an ancestor by its stack index (a breadcrumb segment). */
  | { type: 'jump-to'; index: number }
  /** Starts over at another root (the root switcher). */
  | { type: 'switch-root'; root: FolderBrowserLocation }
  /**
   * Shows a folder by its full path from a root: a remembered destination, a
   * recent chip, a search result's folder, or `Show in Files`.
   */
  | {
      type: 'open-at';
      path: readonly FolderBrowserLocation[];
    };

export const createFolderBrowserNavigation = (
  root: FolderBrowserLocation,
): FolderBrowserNavigation => ({ stack: [root] });

export const getCurrentFolderBrowserLocation = (
  navigation: FolderBrowserNavigation,
): FolderBrowserLocation => navigation.stack[navigation.stack.length - 1];

export const canGoBackInFolderBrowser = (
  navigation: FolderBrowserNavigation,
): boolean => navigation.stack.length > 1;

const toNonEmptyStack = (
  locations: readonly FolderBrowserLocation[],
): FolderBrowserNavigation['stack'] | null => {
  const [first, ...rest] = locations;

  return first ? [first, ...rest] : null;
};

/**
 * Every action returns the same object when it changes nothing (back at a
 * root, a breadcrumb jump to the shown folder, an empty path), so a
 * `useReducer` caller does not re-render or reload for it.
 */
export const folderBrowserNavigationReducer = (
  navigation: FolderBrowserNavigation,
  action: FolderBrowserNavigationAction,
): FolderBrowserNavigation => {
  const current = getCurrentFolderBrowserLocation(navigation);

  switch (action.type) {
    case 'open':
      return action.folder.id === current.id
        ? navigation
        : {
            stack: [
              ...navigation.stack,
              { ...action.folder, rootId: current.rootId },
            ],
          };
    case 'go-back':
      return canGoBackInFolderBrowser(navigation)
        ? { stack: [navigation.stack[0], ...navigation.stack.slice(1, -1)] }
        : navigation;
    case 'jump-to': {
      const isAncestor =
        Number.isInteger(action.index) &&
        action.index >= 0 &&
        action.index < navigation.stack.length - 1;

      return isAncestor
        ? {
            stack: [
              navigation.stack[0],
              ...navigation.stack.slice(1, action.index + 1),
            ],
          }
        : navigation;
    }
    case 'switch-root':
      return createFolderBrowserNavigation(action.root);
    case 'open-at': {
      const stack = toNonEmptyStack(action.path);

      return stack ? { stack } : navigation;
    }
  }
};

/**
 * The breadcrumb for `ExplorerBreadcrumbBar`: one segment per stack entry,
 * root first; every segment but the shown folder jumps back to it.
 */
export const buildFolderBrowserBreadcrumbs = (
  navigation: FolderBrowserNavigation,
  onJumpTo: (index: number) => void,
): ExplorerBreadcrumbItem[] => {
  const lastIndex = navigation.stack.length - 1;

  return navigation.stack.map((location, index) => ({
    isCurrent: index === lastIndex,
    // A folder can appear twice in a path only through corrupt data; the
    // index keeps keys unique anyway.
    key: `${index}:${location.id}`,
    label: location.name,
    onPress: index === lastIndex ? undefined : () => onJumpTo(index),
  }));
};

export type FolderBrowserNavigationCopy = {
  /** The parent's name, or the caller's fallback (such as `Drive`) at a root. */
  eyebrow: string;
  title: string;
};

/** The navigation bar's text: the shown folder, under its parent's name. */
/**
 * Every folder navigation bar's eyebrow (approved mock): the parent folder's
 * name, or at a root what the root belongs to (`Library`, `Google Drive`).
 */
export const describeFolderNavigationEyebrow = (
  parentName: string | undefined,
  rootEyebrow: string,
): string => parentName ?? rootEyebrow;

export const getFolderBrowserNavigationCopy = (
  navigation: FolderBrowserNavigation,
  rootEyebrow: string,
): FolderBrowserNavigationCopy => {
  const parent = navigation.stack[navigation.stack.length - 2];

  return {
    eyebrow: describeFolderNavigationEyebrow(parent?.name, rootEyebrow),
    title: getCurrentFolderBrowserLocation(navigation).name,
  };
};

const PATH_SEPARATOR = ' / ';

/** A folder's full path as one line (`Library / Choir / Spring`), for a screen's footer. */
export const formatFolderBrowserPath = (
  path: readonly Pick<FolderBrowserLocation, 'name'>[],
): string => path.map(({ name }) => name).join(PATH_SEPARATOR);
