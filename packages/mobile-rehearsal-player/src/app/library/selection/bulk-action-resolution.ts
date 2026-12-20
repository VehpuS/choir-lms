import type { MakeCompositeOffer } from './make-composite-selection';
import type { BulkSelectionItem } from './playback-expansion';

export type BulkSurface =
  | 'files'
  | 'library-search'
  | 'loops'
  | 'playlist-detail'
  | 'playlists'
  | 'tag-detail'
  | 'tracks';

export type BulkActionId =
  | 'add-to-playlist'
  | 'add-to-queue'
  | 'copy-to-folder'
  | 'delete-from-folder'
  | 'edit-tags'
  | 'keep-offline'
  | 'make-composite'
  | 'move-to-folder'
  | 'play'
  | 'play-next'
  | 'remove-from-library'
  | 'remove-from-playlist'
  | 'remove-offline'
  | 'save-as-playlist';

export const BULK_ACTION_LABELS: Record<BulkActionId, string> = {
  'add-to-playlist': 'Add to playlist',
  'add-to-queue': 'Add to queue',
  'copy-to-folder': 'Copy to folder',
  'delete-from-folder': 'Delete from folder',
  'edit-tags': 'Edit tags',
  'keep-offline': 'Keep offline',
  'make-composite': 'Make composite…',
  'move-to-folder': 'Move to folder',
  play: 'Play',
  'play-next': 'Play next',
  'remove-from-library': 'Remove from library',
  'remove-from-playlist': 'Remove from playlist',
  'remove-offline': 'Remove from offline',
  'save-as-playlist': 'Save as playlist',
};

// Bar labels that must be shorter than the sheet's (`Make compo…` truncated at
// phone width, composite-tracks 12.6); the full name stays in the overflow.
const BULK_BAR_LABELS: Partial<Record<BulkActionId, string>> = {
  'make-composite': 'Composite…',
};

export type ResolvedBulkAction = {
  barLabel?: string;
  disabledReason?: string;
  /** Selected folders an action leaves out (copy, remove from library). */
  excludedFolderCount: number;
  id: BulkActionId;
  isDisabled: boolean;
  label: string;
  tone: 'accent' | 'destructive' | 'neutral';
};

type ResolveBulkActionsOptions = {
  /**
   * Something is playing, so there is a queue to join: `Play next` and `Add
   * to queue` are offered too, first in the overflow. `Play` is on the bar
   * either way (play-or-queue-by-playback-state).
   */
  canQueue: boolean;
  /** Effective item count from `expandSelectionForPlayback`. */
  effectivePlayableCount: number;
  items: readonly BulkSelectionItem[];
  /** Offers `Make composite…` (Tracks and Files); absent or null leaves it off. */
  makeComposite?: MakeCompositeOffer | null;
  surface: BulkSurface;
};

// Display order: the three always-visible actions first (design Decision 9,
// with `Play` from play-or-queue-by-playback-state), then the rest of the
// spec's list. Move / Delete appear on Files only and Remove from playlist on
// playlist detail only. The queue actions join while something plays (see
// `addQueueActions`).
const PLAYBACK_AND_PLAYLIST_ACTIONS: readonly BulkActionId[] = [
  'play',
  'add-to-playlist',
  'save-as-playlist',
];
const QUEUE_ACTIONS: readonly BulkActionId[] = ['play-next', 'add-to-queue'];
// Like playback, these expand folders and playlists into their audio files.
const OFFLINE_ACTIONS: readonly BulkActionId[] = [
  'keep-offline',
  'remove-offline',
];
const ENTITY_ACTIONS: readonly BulkActionId[] = [
  ...PLAYBACK_AND_PLAYLIST_ACTIONS,
  'edit-tags',
  ...OFFLINE_ACTIONS,
  'copy-to-folder',
  'remove-from-library',
];

const SURFACE_ACTIONS: Record<BulkSurface, readonly BulkActionId[]> = {
  files: [
    ...PLAYBACK_AND_PLAYLIST_ACTIONS,
    'edit-tags',
    ...OFFLINE_ACTIONS,
    'copy-to-folder',
    'move-to-folder',
    'delete-from-folder',
    'remove-from-library',
  ],
  'library-search': ENTITY_ACTIONS,
  loops: ENTITY_ACTIONS,
  // Selected rows here are entries, not library entities, so the actions that
  // act on entities (tags, copy, remove from library) are not offered.
  'playlist-detail': [
    ...PLAYBACK_AND_PLAYLIST_ACTIONS,
    ...OFFLINE_ACTIONS,
    'remove-from-playlist',
  ],
  playlists: ENTITY_ACTIONS,
  'tag-detail': ENTITY_ACTIONS,
  tracks: ENTITY_ACTIONS,
};

const PLAYBACK_ACTIONS: ReadonlySet<BulkActionId> = new Set([
  ...PLAYBACK_AND_PLAYLIST_ACTIONS,
  ...QUEUE_ACTIONS,
  ...OFFLINE_ACTIONS,
]);

const LAST_BAR_ACTION: BulkActionId = 'save-as-playlist';

/**
 * Before anything plays there is no queue, so `Play next` and `Add to queue`
 * would both just start the selection: only `Play` is offered. While
 * something plays the two queue actions follow the bar's three, first in the
 * overflow, and `Play` starts the selection as a new queue.
 */
const addQueueActions = (
  ids: readonly BulkActionId[],
  canQueue: boolean,
): BulkActionId[] =>
  canQueue
    ? ids.flatMap((id) =>
        id === LAST_BAR_ACTION ? [id, ...QUEUE_ACTIONS] : [id],
      )
    : [...ids];
const DESTRUCTIVE_ACTIONS: ReadonlySet<BulkActionId> = new Set([
  'delete-from-folder',
  'remove-from-library',
  'remove-from-playlist',
]);

const NOTHING_SELECTED_REASON = 'Nothing is selected.';
const NOTHING_PLAYABLE_REASON =
  'This selection has no tracks or loops to play.';

type DisabledCheck = { excludedFolderCount: number; reason: string | null };

const countFolders = (items: readonly BulkSelectionItem[]) =>
  items.filter((item) => item.kind === 'folder').length;

const getDisabledCheck = (
  id: BulkActionId,
  options: ResolveBulkActionsOptions,
): DisabledCheck => {
  const folderCount = countFolders(options.items);

  if (options.items.length === 0) {
    return { excludedFolderCount: 0, reason: NOTHING_SELECTED_REASON };
  }

  if (PLAYBACK_ACTIONS.has(id)) {
    return {
      excludedFolderCount: 0,
      reason:
        options.effectivePlayableCount === 0 ? NOTHING_PLAYABLE_REASON : null,
    };
  }

  // Neither operation exists for folders today (design Decision 10).
  if (id === 'copy-to-folder' || id === 'remove-from-library') {
    const onlyFolders = folderCount === options.items.length;
    const folderHint =
      id === 'remove-from-library' && options.surface === 'files'
        ? 'Folders can only be removed with "Delete from folder".'
        : id === 'copy-to-folder'
          ? 'Folders cannot be copied.'
          : 'Folders cannot be removed from the library.';

    return {
      excludedFolderCount: folderCount,
      reason: onlyFolders ? folderHint : null,
    };
  }

  return { excludedFolderCount: 0, reason: null };
};

/**
 * The bulk actions a surface offers for the current selection, in display
 * order, each with whether it can run now and why not. Pure data: handlers are
 * attached by the surface, so the rules can be tested without UI.
 */
// Tracks and Files (a tracks-only selection; folders and other files are not stems).
const MAKE_COMPOSITE_SURFACES: ReadonlySet<BulkSurface> = new Set([
  'files',
  'tracks',
]);
const MAKE_COMPOSITE_PRECEDES: BulkActionId = 'add-to-playlist';

/**
 * Where `Make composite…` goes: first in the overflow sheet, straight after
 * the bar's last action. When the tracks are all the same length it is
 * emphasised and takes the slot in front of `Add to playlist`, so it stays on
 * the bar (the bar keeps its three visible actions).
 */
const placeMakeComposite = (
  ids: readonly BulkActionId[],
  offer: MakeCompositeOffer,
): BulkActionId[] => {
  const at = offer.emphasised
    ? ids.indexOf(MAKE_COMPOSITE_PRECEDES)
    : ids.indexOf(LAST_BAR_ACTION) + 1;

  return [...ids.slice(0, at), 'make-composite', ...ids.slice(at)];
};

/**
 * The bulk actions a surface offers for the current selection, in display
 * order, each with whether it can run now and why not. Pure data: handlers are
 * attached by the surface, so the rules can be tested without UI.
 */
export const resolveBulkActions = (
  options: ResolveBulkActionsOptions,
): ResolvedBulkAction[] => {
  const offer = MAKE_COMPOSITE_SURFACES.has(options.surface)
    ? options.makeComposite
    : null;
  const ids = addQueueActions(
    SURFACE_ACTIONS[options.surface],
    options.canQueue,
  );

  return (offer ? placeMakeComposite(ids, offer) : ids).map((id) => {
    const { excludedFolderCount, reason } = getDisabledCheck(id, options);

    return {
      ...(reason === null ? {} : { disabledReason: reason }),
      excludedFolderCount,
      id,
      isDisabled: reason !== null,
      label: BULK_ACTION_LABELS[id],
      ...(BULK_BAR_LABELS[id] ? { barLabel: BULK_BAR_LABELS[id] } : {}),
      tone: DESTRUCTIVE_ACTIONS.has(id)
        ? 'destructive'
        : id === 'make-composite' && offer?.emphasised
          ? 'accent'
          : 'neutral',
    };
  });
};
