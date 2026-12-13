import type { PlacementItem, PlacementMode } from '@org/audio-library-runtime';
import type { RehearsalLibraryFoldersById } from '@org/audio-library-models';

import {
  allowEveryDestination,
  blockMoveIntoSelection,
  blockMoveToOrigin,
  combineDestinationRules,
  type FolderBrowserDestinationRule,
  type FolderPickerVerb,
} from '../components/folder-browser/model/destination-rules';

export const getBulkDestinationVerb = (
  mode: PlacementMode,
): FolderPickerVerb => (mode === 'copy' ? 'Copy' : 'Move');

/** The sheet's eyebrow over `Choose a folder`: `Move 3 items`. */
export const describeBulkDestinationEyebrow = (
  mode: PlacementMode,
  count: number,
) =>
  `${getBulkDestinationVerb(mode)} ${count} ${count === 1 ? 'item' : 'items'}`;

const getPlacementItemParentId = (item: PlacementItem) =>
  item.kind === 'folder'
    ? item.folder.parentFolderId
    : item.fileLink.parentFolderId;

/**
 * The one folder every selected item sits in, or null when they come from
 * several (a selection made in a flat view such as Loops can span folders).
 * It reads `(current folder)` in the picker, and a move there is refused.
 */
export const getBulkSelectionOriginFolderId = (
  items: readonly PlacementItem[],
): string | null => {
  const parentIds = new Set(items.map(getPlacementItemParentId));

  if (parentIds.size !== 1) {
    return null;
  }

  return [...parentIds][0] ?? null;
};

/**
 * Where a bulk selection can go. A move cannot go into a selected folder or
 * below it, nor back where every item already sits; a copy can go anywhere
 * (folders cannot be copied, which the placement plan reports per item).
 */
export const buildBulkDestinationRule = (options: {
  foldersById: RehearsalLibraryFoldersById;
  items: readonly PlacementItem[];
  mode: PlacementMode;
}): FolderBrowserDestinationRule => {
  if (options.mode === 'copy') {
    return allowEveryDestination;
  }

  const selectedFolderIds = new Set(
    options.items.flatMap((item) =>
      item.kind === 'folder' ? [item.folder.id] : [],
    ),
  );

  return combineDestinationRules(
    blockMoveIntoSelection(selectedFolderIds, options.foldersById),
    blockMoveToOrigin(getBulkSelectionOriginFolderId(options.items)),
  );
};
