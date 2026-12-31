import { delay } from 'es-toolkit';

const POLL_MS = 50;

/**
 * Waits for the app to show a change, checking first without waiting. False
 * when it did not within `timeoutMs`.
 */
export const waitUntil = async (
  isTrue: () => boolean,
  timeoutMs: number,
): Promise<boolean> => {
  const lastMs = Date.now() + timeoutMs;

  while (!isTrue()) {
    if (Date.now() >= lastMs) {
      return false;
    }

    await delay(POLL_MS);
  }

  return true;
};

/** For the screen to show what was just saved on the device. */
export const SAVE_TIMEOUT_MS = 3000;
