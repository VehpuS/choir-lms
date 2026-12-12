import type { PlayableItem } from '@org/audio-library-models';

import type {
  IntroAnalysisJob,
  IntroAnalysisStage,
} from './intro-analysis-job';

export type StartIntroAnalysis = (request: {
  accessToken: string | null;
  item: PlayableItem;
  onStage: (stage: IntroAnalysisStage) => void;
  /** Where to start listening, in milliseconds from the item's start. */
  startMs: number;
}) => IntroAnalysisJob;

/**
 * Native has no decoder yet (see `peak-extractor.ts`), so the audio check is
 * web only and the sheet does not offer it here.
 */
export const startIntroAnalysis: StartIntroAnalysis | null = null;
