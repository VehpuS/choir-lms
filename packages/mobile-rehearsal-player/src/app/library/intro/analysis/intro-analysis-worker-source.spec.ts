/// <reference types="node" />

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import vm from 'node:vm';

import { buildIntroAnalysisWorkerSource } from './intro-analysis-worker-source';

const LIBRARY_ASSET = new URL(
  '../../../../../assets/audio/realtime-bpm-analyzer.jslib',
  import.meta.url,
);
const SAMPLE_RATE = 22_050;

type Reading = {
  bpm: number;
  confidence: number | null;
  firstBeatSec: number;
};

/** Thirty seconds of short clicks, silent before `startSec`. */
const clickTrack = (bpm: number, startSec: number) => {
  const samples = new Float32Array(SAMPLE_RATE * 30);
  for (let time = startSec; time < 30; time += 60 / bpm) {
    const first = Math.round(time * SAMPLE_RATE);
    for (let k = 0; k < 400 && first + k < samples.length; k += 1) {
      samples[first + k] = Math.sin(k / 3) * Math.exp(-k / 80) * 0.8;
    }
  }
  return samples;
};

/** Runs the worker as the browser would, with the asset's library. */
const runWorker = async (samples: Float32Array) => {
  const posted: unknown[] = [];
  const self: {
    onmessage?: (event: { data: unknown }) => Promise<void>;
    postMessage: (message: unknown) => void;
  } = { postMessage: (message) => posted.push(message) };
  vm.runInNewContext(
    buildIntroAnalysisWorkerSource(readFileSync(LIBRARY_ASSET, 'utf8')),
    { Float32Array, self },
  );
  await self.onmessage?.({ data: { sampleRate: SAMPLE_RATE, samples } });
  // The messages come from the worker's own realm, as structured clones would.
  return JSON.parse(JSON.stringify(posted)) as unknown[];
};

describe('the audio check worker', () => {
  it('ships the installed beat tracker unchanged', () => {
    const installed = createRequire(import.meta.url).resolve(
      'realtime-bpm-analyzer/node',
    );

    // After upgrading the package, copy its `dist/node.cjs` over the asset.
    assert.equal(
      readFileSync(LIBRARY_ASSET, 'utf8'),
      readFileSync(installed.replace(/node\.mjs$/, 'node.cjs'), 'utf8'),
    );
  });

  for (const [bpm, startSec] of [
    [120, 0.73],
    [139, 2.2],
  ] as const) {
    it(`finds ${bpm} BPM and the first beat at ${startSec} s`, async () => {
      const [message] = await runWorker(clickTrack(bpm, startSec));
      const { reading } = message as { reading: Reading; type: string };

      assert.equal((message as { type: string }).type, 'result');
      assert.ok(Math.abs(reading.bpm - bpm) <= 1, `read ${reading.bpm}`);
      assert.ok(
        Math.abs(reading.firstBeatSec - startSec) <= 0.02,
        `first beat at ${reading.firstBeatSec}`,
      );
    });
  }

  it('reports silence as no tempo', async () => {
    const posted = await runWorker(new Float32Array(SAMPLE_RATE * 30));

    assert.deepEqual(posted, [{ reading: null, type: 'result' }]);
  });
});
