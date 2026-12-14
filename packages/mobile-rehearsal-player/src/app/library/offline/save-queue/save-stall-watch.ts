/** A file that shows no progress this long is given up on and tried again. */
export const SAVE_STALL_MS = 90_000;

export const SAVE_STALL_ERROR_NAME = 'SaveStallError';

/** The file stopped moving: no bytes and no answer from the device storage. */
export class SaveStallError extends Error {
  constructor() {
    super('The file stopped saving and will be tried again.');
    this.name = SAVE_STALL_ERROR_NAME;
  }
}

type StallTimers = {
  clearTimer: (handle: unknown) => void;
  setTimer: (callback: () => void, delayMs: number) => unknown;
};

/**
 * Runs one file's keep and rejects with `SaveStallError` when it shows no
 * activity for `stallMs`. The keep calls `onActivity` as bytes arrive. A keep
 * stuck on something that never answers (a download the network dropped
 * without a word, a storage change the browser abandoned) would otherwise
 * hold its place in the save forever, and the save would sit at "0 of N".
 * `onStall` lets the caller cancel the stuck work; the save moves on either
 * way.
 */
export const watchForStall = <Result>(
  run: (onActivity: () => void) => Promise<Result>,
  options: StallTimers & { onStall: () => void; stallMs?: number },
): Promise<Result> => {
  const stallMs = options.stallMs ?? SAVE_STALL_MS;

  return new Promise<Result>((resolve, reject) => {
    let isSettled = false;
    let timer: unknown = null;

    const settle = (finish: () => void) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      options.clearTimer(timer);
      finish();
    };
    const arm = () => {
      if (isSettled) {
        return;
      }

      options.clearTimer(timer);
      timer = options.setTimer(() => {
        settle(() => {
          options.onStall();
          reject(new SaveStallError());
        });
      }, stallMs);
    };

    arm();
    run(arm).then(
      (value) => {
        settle(() => {
          resolve(value);
        });
      },
      (error: unknown) => {
        settle(() => {
          reject(error);
        });
      },
    );
  });
};
