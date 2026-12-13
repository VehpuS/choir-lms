import { useCallback, useEffect, useRef, useState } from 'react';

import type {
  IntroAnalysisJob,
  IntroAnalysisStage,
} from './intro-analysis-job';
import type { IntroAnalysisOutcome } from './intro-audio-analysis';

export type StartAudioCheck = (request: {
  /** Where to start listening, in milliseconds from the item's start. */
  fromMs: number;
  onStage: (stage: IntroAnalysisStage) => void;
}) => IntroAnalysisJob;

export type IntroAnalysisState =
  | { status: 'idle' }
  | { status: 'running'; stage: IntroAnalysisStage }
  | {
      status: 'done';
      outcome: Exclude<IntroAnalysisOutcome, { kind: 'cancelled' }>;
    };

const IDLE: IntroAnalysisState = { status: 'idle' };

/**
 * The sheet's audio check: one job at a time, started at once when the sheet
 * opens, stopped by `Stop` or by closing the sheet.
 */
export const useIntroAnalysis = (
  start: StartAudioCheck | undefined,
  openingFromMs: number,
) => {
  const [state, setState] = useState<IntroAnalysisState>(IDLE);
  const current = useRef<IntroAnalysisJob | null>(null);
  // Only the latest job may report its progress.
  const activeToken = useRef<object | null>(null);

  // The latest starter, so a new one each render does not restart the check.
  const starter = useRef(start);
  starter.current = start;

  const run = useCallback((fromMs: number) => {
    const startJob = starter.current;

    if (!startJob) {
      return;
    }

    current.current?.cancel();
    const token = {};
    activeToken.current = token;
    const job = startJob({
      fromMs,
      onStage: (stage) => {
        if (activeToken.current === token) {
          setState({ stage, status: 'running' });
        }
      },
    });
    current.current = job;
    setState((previous) =>
      previous.status === 'running'
        ? previous
        : { stage: 'downloading', status: 'running' },
    );
    void job.result.then((outcome) => {
      if (current.current !== job) {
        return;
      }

      activeToken.current = null;
      current.current = null;
      setState(
        outcome.kind === 'cancelled' ? IDLE : { outcome, status: 'done' },
      );
    });
  }, []);

  const stop = useCallback(() => {
    current.current?.cancel();
  }, []);

  const opening = useRef(openingFromMs);

  useEffect(() => {
    run(opening.current);

    return () => {
      const job = current.current;
      current.current = null;
      activeToken.current = null;
      job?.cancel();
    };
  }, [run]);

  return { run, state, stop };
};
