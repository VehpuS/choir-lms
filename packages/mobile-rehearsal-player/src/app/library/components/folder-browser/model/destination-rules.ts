import {
  isFolderInsideAny,
  type RehearsalLibraryFoldersById,
} from '@org/audio-library-models';
import { SHARED_FOLDERS_ROOT_LOCATION } from '@org/google-drive';

import type { FolderBrowserLocation } from './navigation';

/** Why a folder cannot be chosen as a destination. */
export type FolderBrowserRefusal = {
  /**
   * True when nothing inside the folder can be chosen either (a folder being
   * moved, and so all of its subfolders). Only then is its row dimmed, since
   * opening it could not lead anywhere useful.
   */
  includesContents: boolean;
  reason: string;
};

/** A caller's destination rule (design Decision 5). */
export type FolderBrowserDestinationRule = (
  location: FolderBrowserLocation,
) => true | FolderBrowserRefusal;

export const MOVE_INTO_SELECTION_REASON = "A folder can't move into itself.";
export const MOVE_TO_ORIGIN_REASON = 'The selection is already here.';
export const DRIVE_SHARED_ROOT_REASON = 'Open a shared folder to save into it.';

/** Every location is allowed; the rule a picker uses when the caller gives none. */
export const allowEveryDestination: FolderBrowserDestinationRule = () => true;

/** Applies rules in order; the first refusal wins. */
export const combineDestinationRules = (
  ...rules: readonly FolderBrowserDestinationRule[]
): FolderBrowserDestinationRule => {
  return (location) => {
    for (const rule of rules) {
      const result = rule(location);

      if (result !== true) {
        return result;
      }
    }

    return true;
  };
};

/**
 * No move into a selected folder or anything inside it, which would put a
 * folder inside itself (the bulk picker's guard, now shared by every picker).
 */
export const blockMoveIntoSelection = (
  selectedFolderIds: ReadonlySet<string>,
  foldersById: RehearsalLibraryFoldersById,
): FolderBrowserDestinationRule => {
  return (location) =>
    isFolderInsideAny(location.id, selectedFolderIds, foldersById)
      ? { includesContents: true, reason: MOVE_INTO_SELECTION_REASON }
      : true;
};

/**
 * No move into the folder the selection already sits in (a move there changes
 * nothing). A copy there is allowed, so only move callers add this rule.
 */
export const blockMoveToOrigin = (
  originFolderId: string | null | undefined,
): FolderBrowserDestinationRule => {
  return (location) =>
    originFolderId != null && location.id === originFolderId
      ? { includesContents: false, reason: MOVE_TO_ORIGIN_REASON }
      : true;
};

/**
 * Nothing can be saved at the `Shared with me` root itself, only into a
 * folder under it (the Drive folder picker's `canSaveHere`).
 */
export const blockDriveRoot = (
  rootKind: 'shared',
): FolderBrowserDestinationRule => {
  const blockedRootId =
    rootKind === 'shared' ? SHARED_FOLDERS_ROOT_LOCATION.id : null;

  return (location) =>
    location.id === blockedRootId
      ? { includesContents: false, reason: DRIVE_SHARED_ROOT_REASON }
      : true;
};

export type FolderPickerVerb = 'Add' | 'Copy' | 'Import' | 'Move' | 'Save';

export type FolderPickerCommit = {
  /** Includes the folder name, so a screen reader says where it goes. */
  accessibilityLabel: string;
  isDisabled: boolean;
  label: string;
  /** Shown above the footer and read as the button's hint when disabled. */
  reason?: string;
};

const CURRENT_FOLDER_SUFFIX = ' (current folder)';

/**
 * The footer's one commit for the folder being shown: `Move here`, with
 * `(current folder)` when it is where the item already is, disabled with the
 * rule's reason when the folder cannot be chosen, or while the caller works.
 */
export const resolveFolderPickerCommit = (options: {
  isBusy?: boolean;
  location: FolderBrowserLocation;
  originFolderId?: string | null;
  rule?: FolderBrowserDestinationRule;
  verb: FolderPickerVerb;
}): FolderPickerCommit => {
  const { location, verb } = options;
  const result = (options.rule ?? allowEveryDestination)(location);
  const suffix =
    options.originFolderId != null && location.id === options.originFolderId
      ? CURRENT_FOLDER_SUFFIX
      : '';
  const label = `${verb} here${suffix}`;
  const refusal = result === true ? undefined : result;

  return {
    accessibilityLabel: `${verb} here, ${location.name}${suffix}`,
    isDisabled: refusal !== undefined || options.isBusy === true,
    label,
    reason: refusal?.reason,
  };
};

export type FolderPickerRowState = {
  isDimmed: boolean;
  /** The row's meta line when dimmed. */
  reason?: string;
};

/**
 * A folder row in a picker: dimmed, with the reason as its meta line, only
 * when the folder and everything inside it are refused. Other refused folders
 * stay pressable, since a folder inside them may be allowed.
 */
export const resolveFolderPickerRow = (
  folder: Pick<FolderBrowserLocation, 'id' | 'name'>,
  shown: FolderBrowserLocation,
  rule: FolderBrowserDestinationRule = allowEveryDestination,
): FolderPickerRowState => {
  const result = rule({ ...folder, rootId: shown.rootId });

  return result !== true && result.includesContents
    ? { isDimmed: true, reason: result.reason }
    : { isDimmed: false };
};
