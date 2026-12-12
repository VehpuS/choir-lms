import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type IntroAnalysisDependencies,
  type IntroAnalysisStage,
  runIntroAnalysis,
} from './intro-analysis-job';

const READING = {
  bpm: 120,
  bpmExact: 120,
  candidates: [],
  confidence: 0.9,
  firstBeatSec: 0.25,
};

const dependencies = (
  overrides: Partial<IntroAnalysisDependencies> = {},
): IntroAnalysisDependencies => ({
  decode: async () => ({
    channels: [new Float32Array(1000 * 40)],
    sampleRate: 1000,
  }),
  download: async () => new Blob(['audio']),
  listen: () => ({ result: Promise.resolve(READING), stop: () => undefined }),
  ...overrides,
});

describe('running the audio check', () => {
  it('reports each stage and places the beat after the start point', async () => {
    const stages: IntroAnalysisStage[] = [];
    let heard = 0;
    const job = runIntroAnalysis(
      dependencies({
        listen: (samples) => {
          heard = samples.length;
          return { result: Promise.resolve(READING), stop: () => undefined };
        },
      }),
      { onStage: (stage) => stages.push(stage), startMs: 2000 },
    );

    assert.deepEqual(await job.result, {
      analysis: {
        bpm: 120,
        confidence: 0.9,
        firstBeatMs: 2250,
        startMs: 2000,
      },
      kind: 'found',
    });
    assert.deepEqual(stages, ['downloading', 'decoding', 'listening']);
    assert.equal(heard, 30_000);
  });

  it('fails without the file or a decoder, and finds nothing past the end', async () => {
    const run = (overrides: Partial<IntroAnalysisDependencies>, startMs = 0) =>
      runIntroAnalysis(dependencies(overrides), {
        onStage: () => undefined,
        startMs,
      }).result;

    assert.deepEqual(await run({ download: async () => null }), {
      kind: 'failed',
    });
    assert.deepEqual(await run({ decode: async () => null }), {
      kind: 'failed',
    });
    assert.deepEqual(
      await run({
        listen: () => ({
          result: Promise.reject(new Error('worker broke')),
          stop: () => undefined,
        }),
      }),
      { kind: 'failed' },
    );
    assert.deepEqual(await run({}, 60_000), { kind: 'none' });
  });

  it('stops the worker when cancelled', async () => {
    let stopped = false;
    let listening = false;
    const job = runIntroAnalysis(
      dependencies({
        listen: () => {
          listening = true;
          return {
            result: new Promise(() => undefined),
            stop: () => {
              stopped = true;
            },
          };
        },
      }),
      { onStage: () => undefined, startMs: 0 },
    );

    while (!listening) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    job.cancel();

    assert.deepEqual(await job.result, { kind: 'cancelled' });
    assert.equal(stopped, true);
  });
});
