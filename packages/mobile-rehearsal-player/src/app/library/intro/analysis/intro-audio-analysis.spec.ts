import { rankIntroTempoCandidates } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  analysisTempoCandidate,
  introAnalysisOutcome,
  monoWindow,
} from './intro-audio-analysis';

describe('the audio check', () => {
  it('averages the channels over the listened span', () => {
    const left = Float32Array.from([0, 0.2, 0.4, 0.6, 0.8, 1]);
    const right = Float32Array.from([0, 0, 0, 0.2, 0.2, 0.2]);

    // 1000 samples a second: from 2 ms, for 3 ms.
    assert.deepEqual(
      Array.from(monoWindow([left, right], 1000, 2, 0.003)).map((value) =>
        Number(value.toFixed(2)),
      ),
      [0.2, 0.4, 0.5],
    );
    assert.equal(monoWindow([left], 1000, 5, 30).length, 1);
    assert.equal(monoWindow([left], 1000, 9, 30).length, 0);
  });

  it('places the first beat on the track and rounds the tempo', () => {
    assert.deepEqual(
      introAnalysisOutcome(
        {
          bpm: 140,
          bpmExact: 139.83,
          candidates: [],
          confidence: 0.9,
          firstBeatSec: 0.4126,
        },
        1160,
      ),
      {
        analysis: {
          bpm: 139.8,
          confidence: 0.9,
          firstBeatMs: 1573,
          startMs: 1160,
        },
        kind: 'found',
      },
    );
    assert.deepEqual(introAnalysisOutcome(null, 0), { kind: 'none' });
  });

  it('gives no suggestion when the reading is weak', () => {
    const analysis = { bpm: 120, firstBeatMs: 0, startMs: 0 };

    assert.equal(
      rankIntroTempoCandidates([
        analysisTempoCandidate({ ...analysis, confidence: 0.2 }),
      ]).suggested,
      null,
    );
    assert.equal(
      rankIntroTempoCandidates([
        analysisTempoCandidate({ ...analysis, confidence: null }),
      ]).suggested,
      null,
    );
    assert.equal(
      rankIntroTempoCandidates([
        analysisTempoCandidate({ ...analysis, confidence: 0.8 }),
      ]).suggested?.phaseMs,
      0,
    );
  });
});
