import {
  type IntroAnalysisOutcome,
  type IntroAnalysisReading,
  introAnalysisOutcome,
  monoWindow,
} from './intro-audio-analysis';

/** What the audio check is doing, for its progress line. */
export type IntroAnalysisStage = 'downloading' | 'decoding' | 'listening';

export type IntroAnalysisListening = {
  result: Promise<IntroAnalysisReading | null>;
  stop: () => void;
};

export type IntroAnalysisDependencies = {
  /** The file's bytes, or null when they cannot be had. */
  download: () => Promise<Blob | null>;
  decode: (
    audio: Blob,
  ) => Promise<{ channels: Float32Array[]; sampleRate: number } | null>;
  /** Runs the beat tracker away from the screen's thread. */
  listen: (samples: Float32Array, sampleRate: number) => IntroAnalysisListening;
};

export type IntroAnalysisJob = {
  cancel: () => void;
  /** Settles once, with `cancelled` as soon as the job is cancelled. */
  result: Promise<IntroAnalysisOutcome>;
};

/**
 * Downloads, decodes and listens to 30 s of the item from `startMs`. The
 * outcome's times are on the item's own timeline.
 */
export const runIntroAnalysis = (
  dependencies: IntroAnalysisDependencies,
  {
    fileOffsetMs = 0,
    onStage,
    startMs,
  }: {
    /** Where the item starts in its file: a loop's start, else 0. */
    fileOffsetMs?: number;
    onStage: (stage: IntroAnalysisStage) => void;
    /** Where to start listening, in milliseconds from the item's start. */
    startMs: number;
  },
): IntroAnalysisJob => {
  let cancelled = false;
  let stopListening: (() => void) | undefined;
  let settle: (outcome: IntroAnalysisOutcome) => void = () => undefined;
  const result = new Promise<IntroAnalysisOutcome>((resolve) => {
    settle = resolve;
  });

  const run = async (): Promise<IntroAnalysisOutcome> => {
    onStage('downloading');
    const audio = await dependencies.download();

    if (cancelled || !audio) {
      return cancelled ? { kind: 'cancelled' } : { kind: 'failed' };
    }

    onStage('decoding');
    const decoded = await dependencies.decode(audio);

    if (cancelled || !decoded) {
      return cancelled ? { kind: 'cancelled' } : { kind: 'failed' };
    }

    const samples = monoWindow(
      decoded.channels,
      decoded.sampleRate,
      fileOffsetMs + startMs,
    );

    if (samples.length === 0) {
      return { kind: 'none' };
    }

    onStage('listening');
    const listening = dependencies.listen(samples, decoded.sampleRate);
    stopListening = listening.stop;
    const reading = await listening.result;

    return introAnalysisOutcome(reading, startMs);
  };

  run().then(settle, () => {
    settle({ kind: 'failed' });
  });

  return {
    cancel: () => {
      cancelled = true;
      stopListening?.();
      settle({ kind: 'cancelled' });
    },
    result,
  };
};
