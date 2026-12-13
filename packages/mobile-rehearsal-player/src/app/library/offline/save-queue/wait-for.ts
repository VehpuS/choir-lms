import type { AbortSignalLike } from '../offline-keeping';

const createWaitAbortError = () => {
  const error = new Error('The wait was cancelled.');

  error.name = 'AbortError';

  return error;
};

/** Resolves after `delayMs`, or rejects with an abort error when `signal` fires. */
export const waitFor = (delayMs: number, signal: AbortSignalLike) => {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(createWaitAbortError());

      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      reject(createWaitAbortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
};
