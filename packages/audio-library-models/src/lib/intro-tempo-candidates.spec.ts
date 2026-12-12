import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  introTemposAgree,
  rankIntroTempoCandidates,
  scaleIntroBpm,
} from './intro-tempo-candidates.ts';

const summary = (ranked: ReturnType<typeof rankIntroTempoCandidates>) =>
  ranked.candidates.map(({ source, bpm, confident }) => [
    source,
    bpm,
    confident,
  ]);

describe('tempo candidates', () => {
  it('pre-fills an online tempo that analysis confirms at half speed', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'analysis', bpm: 64.2, confidence: 0.8 },
      { source: 'online', bpm: 128 },
    ]);

    assert.deepEqual(summary(ranked), [
      ['online', 128, true],
      ['analysis', 64.2, true],
    ]);
    assert.equal(ranked.suggested?.bpm, 128);
    assert.deepEqual(ranked.suggested?.agreesWith, ['analysis']);
    assert.equal(ranked.sourcesDisagree, false);
  });

  it('shows both and marks neither when online and analysis disagree', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'online', bpm: 120 },
      { source: 'analysis', bpm: 108, confidence: 0.9 },
    ]);

    assert.deepEqual(summary(ranked), [
      ['online', 120, false],
      ['analysis', 108, false],
    ]);
    assert.equal(ranked.sourcesDisagree, true);
  });

  it('never marks a source confident by itself', () => {
    const ranked = rankIntroTempoCandidates([{ source: 'online', bpm: 120 }]);

    assert.equal(ranked.suggested?.confident, false);
    assert.equal(ranked.sourcesDisagree, false);
  });

  it('does not let a MIDI and a MusicXML file of the same score confirm each other', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'midi', bpm: 139 },
      { source: 'musicxml', bpm: 139 },
    ]);

    assert.equal(
      ranked.candidates.some(({ confident }) => confident),
      false,
    );
  });

  it('does not count a typed tempo as a source', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'manual', bpm: 100 },
      { source: 'online', bpm: 100 },
    ]);

    assert.deepEqual(summary(ranked), [
      ['online', 100, false],
      ['manual', 100, false],
    ]);
  });

  it('lets taps confirm a score tempo', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'tap', bpm: 138.4 },
      { source: 'midi', bpm: 139 },
    ]);

    assert.deepEqual(summary(ranked), [
      ['midi', 139, true],
      ['tap', 138.4, true],
    ]);
  });

  it('lists confident candidates first, then by source', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'analysis', bpm: 90, confidence: 0.7 },
      { source: 'online', bpm: 120 },
      { source: 'tap', bpm: 89.5 },
      { source: 'midi', bpm: 140 },
    ]);

    assert.deepEqual(summary(ranked), [
      ['tap', 89.5, true],
      ['analysis', 90, true],
      ['midi', 140, false],
      ['online', 120, false],
    ]);
    assert.equal(ranked.sourcesDisagree, true);
  });

  it('drops an analysis below the confidence threshold', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'analysis', bpm: 120, confidence: 0.2 },
    ]);

    assert.equal(ranked.suggested, null);
    assert.deepEqual(ranked.candidates, []);
  });

  it('drops a tempo out of range', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'online', bpm: 400 },
      { source: 'online', bpm: Number.NaN },
    ]);

    assert.deepEqual(ranked.candidates, []);
  });

  it('keeps what each source knows beyond the tempo', () => {
    const ranked = rankIntroTempoCandidates([
      { source: 'analysis', bpm: 120, confidence: 0.9, phaseMs: 160 },
    ]);

    assert.equal(ranked.suggested?.phaseMs, 160);
  });
});

describe('introTemposAgree', () => {
  it('agrees within 2%, either way', () => {
    assert.equal(introTemposAgree(100, 102), true);
    assert.equal(introTemposAgree(102, 100), true);
    assert.equal(introTemposAgree(100, 103), false);
  });

  it('agrees at double or half', () => {
    assert.equal(introTemposAgree(177, 88.5), true);
    assert.equal(introTemposAgree(88.5, 177), true);
    assert.equal(introTemposAgree(120, 80), false);
  });
});

describe('scaleIntroBpm', () => {
  it('doubles and halves within range', () => {
    assert.equal(scaleIntroBpm(88.5, 2), 177);
    assert.equal(scaleIntroBpm(177, 0.5), 88.5);
    assert.equal(scaleIntroBpm(200, 2), 300);
    assert.equal(scaleIntroBpm(25, 0.5), 20);
  });
});
