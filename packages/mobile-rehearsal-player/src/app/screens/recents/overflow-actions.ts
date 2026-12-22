export type RecentsOverflowActionState = {
  disabled: boolean;
  id: 'add-to-queue' | 'play-next' | 'queue-playlist' | 'view-in-library';
  label: string;
};

/**
 * A Recents row's own menu actions. The queue actions show only while
 * something is playing: before that there is no queue to join, and the row's
 * play control already starts the item (play-or-queue-by-playback-state).
 */
export const getRecentsOverflowActionState = (options: {
  canQueueAsNext: boolean;
  isPlaylist?: boolean;
  isViewInLibraryAvailable: boolean;
}): RecentsOverflowActionState[] => {
  const viewInLibrary = {
    disabled: !options.isViewInLibraryAvailable,
    id: 'view-in-library',
    label: 'View in library',
  } satisfies RecentsOverflowActionState;

  if (!options.canQueueAsNext) {
    return [viewInLibrary];
  }

  // A playlist has no single item to play next, so it offers one queueing
  // action: append all of its items.
  if (options.isPlaylist) {
    return [
      { disabled: false, id: 'queue-playlist', label: 'Queue playlist' },
      viewInLibrary,
    ];
  }

  return [
    { disabled: false, id: 'play-next', label: 'Play next' },
    { disabled: false, id: 'add-to-queue', label: 'Add to queue' },
    viewInLibrary,
  ];
};
