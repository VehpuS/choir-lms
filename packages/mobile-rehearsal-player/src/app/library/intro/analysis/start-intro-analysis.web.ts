import { Asset } from 'expo-asset';

import { createSavedTrackPlaybackRequest } from '../../playback/utils/saved-track-playback-view-model';
import { MAX_DECODE_BYTES } from '../../playback/waveform-peaks/peak-extractor.web';
import { downloadAudioForPeaks } from '../../playback/waveform-peaks/peak-prefetch-download.web';
import { decodeTrackAudio } from '../../recording/export/decode-track-audio.web';
import {
  type IntroAnalysisListening,
  runIntroAnalysis,
} from './intro-analysis-job';
import { buildIntroAnalysisWorkerSource } from './intro-analysis-worker-source';
import type { IntroAnalysisReading } from './intro-audio-analysis';
import type { StartIntroAnalysis } from './start-intro-analysis';

// The beat tracker's CommonJS build, served as a file (see
// `intro-analysis-worker-source.spec.ts`, which keeps it identical to the
// installed package's).
const libraryAsset = require('../../../../../assets/audio/realtime-bpm-analyzer.jslib');

// The app's TypeScript config carries no DOM library, so the slice of the
// worker API used here is described structurally (as in `peak-extractor.web`).
type WorkerMessage =
  | { type: 'result'; reading: IntroAnalysisReading | null }
  | { type: 'error'; message: string };

type AnalysisWorker = {
  onerror: (() => void) | null;
  onmessage: ((event: { data: WorkerMessage }) => void) | null;
  postMessage: (message: unknown, transfer: unknown[]) => void;
  terminate: () => void;
};

type WorkerScope = {
  Worker?: new (url: string) => AnalysisWorker;
};

let workerUrl: Promise<string> | null = null;

const loadWorkerUrl = () => {
  workerUrl ??= (async () => {
    const response = await fetch(Asset.fromModule(libraryAsset).uri);

    if (!response.ok) {
      throw new Error(`The beat tracker failed to load (${response.status}).`);
    }

    const source = buildIntroAnalysisWorkerSource(await response.text());

    return URL.createObjectURL(
      new Blob([source], { type: 'text/javascript' } as never),
    );
  })();
  workerUrl.catch(() => {
    workerUrl = null;
  });

  return workerUrl;
};

const listenInWorker = (
  samples: Float32Array,
  sampleRate: number,
): IntroAnalysisListening => {
  let worker: AnalysisWorker | null = null;
  let stopped = false;
  const result = new Promise<IntroAnalysisReading | null>((resolve, reject) => {
    void loadWorkerUrl().then((url) => {
      const WorkerConstructor = (globalThis as WorkerScope).Worker;

      if (stopped || !WorkerConstructor) {
        reject(new Error('No worker'));
        return;
      }

      const started = new WorkerConstructor(url);
      worker = started;
      started.onmessage = ({ data }) => {
        started.terminate();
        if (data.type === 'result') {
          resolve(data.reading);
        } else {
          reject(new Error(data.message));
        }
      };
      started.onerror = () => {
        started.terminate();
        reject(new Error('The audio check worker failed.'));
      };
      started.postMessage({ sampleRate, samples }, [samples.buffer]);
    }, reject);
  });

  return {
    result,
    stop: () => {
      stopped = true;
      worker?.terminate();
    },
  };
};

/** The audio check on the web: the shared download, Web Audio, a worker. */
export const startIntroAnalysis: StartIntroAnalysis | null =
  typeof (globalThis as WorkerScope).Worker === 'function'
    ? ({ accessToken, item, onStage, startMs }) => {
        const { track } = createSavedTrackPlaybackRequest({
          accessToken,
          playableItem: item,
        });

        return runIntroAnalysis(
          {
            decode: async (audio) =>
              audio.size > MAX_DECODE_BYTES ? null : decodeTrackAudio(audio),
            download: () =>
              downloadAudioForPeaks({
                headers: track.headers,
                url: track.url,
                version: track.sourceVersion,
              }),
            listen: listenInWorker,
          },
          { fileOffsetMs: item.range.startMs, onStage, startMs },
        );
      }
    : null;
