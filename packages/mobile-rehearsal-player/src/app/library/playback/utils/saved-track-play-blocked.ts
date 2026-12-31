/**
 * The browser refusing `play()` (autoplay policy). The web track player logs
 * that rejection and carries on, so without this the app would show the next
 * queue item as playing while the audio element stays paused. iOS PWAs refuse
 * a `play()` that no tap started, most often right after a queue advance.
 */
const NOT_ALLOWED_ERROR_NAME = 'NotAllowedError';

/** The title of the notice the user sees for it. */
export const PLAY_BLOCKED_TITLE = 'Tap play to continue';

type PlayBlockedListener = () => void;

const listeners = new Set<PlayBlockedListener>();

export const isSavedTrackPlayBlockedError = (error: unknown) => {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === NOT_ALLOWED_ERROR_NAME
  );
};

export const reportSavedTrackPlayBlocked = () => {
  for (const listener of [...listeners]) {
    listener();
  }
};

/** Returns the unsubscribe function. */
export const subscribeToSavedTrackPlayBlocked = (
  listener: PlayBlockedListener,
) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
