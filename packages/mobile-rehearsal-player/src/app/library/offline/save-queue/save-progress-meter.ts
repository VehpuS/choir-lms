/** The rate is measured over this much recent time. */
const RATE_WINDOW_MS = 10_000;
/** No estimate before the save has run this long ... */
const MIN_ESTIMATE_ELAPSED_MS = 5_000;
/** ... and received this much, so the first figures are not wild. */
const MIN_ESTIMATE_BYTES = 1024 * 1024;
/** An estimate moves by at most this share of itself per update. */
const MAX_ESTIMATE_CHANGE = 1 / 3;
const MS_PER_SECOND = 1000;

type Sample = { atMs: number; bytes: number };

export type ProgressReading = {
  bytesPerSecond?: number;
  secondsLeft?: number;
};

/**
 * Turns "bytes done so far" readings into a download rate and a time left
 * that does not jump about: the rate covers the last ten seconds, and each new
 * estimate stays within a third of the one shown before.
 */
export const createSaveProgressMeter = (startedAtMs: number) => {
  let samples: Sample[] = [{ atMs: startedAtMs, bytes: 0 }];
  let shownSecondsLeft: number | undefined;

  const measureRate = (): number | undefined => {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const elapsedMs = last.atMs - first.atMs;

    return elapsedMs > 0
      ? ((last.bytes - first.bytes) / elapsedMs) * MS_PER_SECOND
      : undefined;
  };

  const smooth = (rawSecondsLeft: number) => {
    if (shownSecondsLeft === undefined) {
      return rawSecondsLeft;
    }

    const low = shownSecondsLeft * (1 - MAX_ESTIMATE_CHANGE);
    const high = shownSecondsLeft * (1 + MAX_ESTIMATE_CHANGE);

    return Math.min(high, Math.max(low, rawSecondsLeft));
  };

  return {
    /**
     * Records `doneBytes` at `nowMs` and reads the rate and time left for
     * `remainingBytes`; pass `canEstimate: false` when the remaining size is
     * too uncertain to estimate.
     */
    read(options: {
      canEstimate: boolean;
      doneBytes: number;
      nowMs: number;
      remainingBytes: number;
    }): ProgressReading {
      const { canEstimate, doneBytes, nowMs, remainingBytes } = options;

      samples.push({ atMs: nowMs, bytes: doneBytes });
      samples = samples.filter((sample, index) => {
        return (
          index === samples.length - 1 || nowMs - sample.atMs <= RATE_WINDOW_MS
        );
      });

      const bytesPerSecond = measureRate();
      const isMeasurable =
        nowMs - startedAtMs >= MIN_ESTIMATE_ELAPSED_MS &&
        doneBytes >= MIN_ESTIMATE_BYTES &&
        bytesPerSecond !== undefined &&
        bytesPerSecond > 0;

      if (!canEstimate || !isMeasurable) {
        shownSecondsLeft = undefined;

        return { bytesPerSecond: isMeasurable ? bytesPerSecond : undefined };
      }

      shownSecondsLeft = smooth(remainingBytes / bytesPerSecond);

      return { bytesPerSecond, secondsLeft: shownSecondsLeft };
    },
    /** Starts measuring again (after a pause, the old rate means nothing). */
    reset(nowMs: number, doneBytes: number) {
      samples = [{ atMs: nowMs, bytes: doneBytes }];
      shownSecondsLeft = undefined;
    },
  };
};
