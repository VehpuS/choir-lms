export type RecordingRowQueueAction = {
  id: 'add-to-queue' | 'play-next';
  label: string;
};

/**
 * The queue actions of a recording row's menu: only where the list can queue
 * and something is playing. Before that there is no queue to join, and the
 * menu's `Play` already starts the recording (play-or-queue-by-playback-state).
 */
export const getRecordingRowQueueActions = (
  canQueue: boolean | undefined,
): RecordingRowQueueAction[] =>
  canQueue
    ? [
        { id: 'play-next', label: 'Play next' },
        { id: 'add-to-queue', label: 'Add to queue' },
      ]
    : [];
