import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractMusicXmlTempo,
  scoreTempoCandidate,
} from './intro-file-tempo.ts';

const score = (
  firstMeasure: string,
  laterMeasure = '',
) => `<?xml version="1.0"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Alto</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">${firstMeasure}</measure>
    <measure number="2">${laterMeasure}</measure>
  </part>
</score-partwise>`;

const time = (beats: number, beatType: number) =>
  `<attributes><divisions>1</divisions><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time></attributes>`;

describe('scoreTempoCandidate', () => {
  it('counts quarters in 4/4', () => {
    assert.deepEqual(
      scoreTempoCandidate({ quarterBpm: 139, meter: [4, 4] }, 'midi'),
      {
        source: 'midi',
        bpm: 139,
        beatsPerBar: 4,
        beatUnit: 4,
      },
    );
  });

  it('counts dotted quarters in 12/8', () => {
    assert.deepEqual(
      scoreTempoCandidate({ quarterBpm: 204, meter: [12, 8] }, 'musicxml'),
      { source: 'musicxml', bpm: 136, beatsPerBar: 4, beatUnit: 8 },
    );
  });

  it('counts two dotted beats in 6/8 and halves in 2/2', () => {
    assert.equal(
      scoreTempoCandidate({ quarterBpm: 90, meter: [6, 8] }, 'midi')?.bpm,
      60,
    );
    assert.equal(
      scoreTempoCandidate({ quarterBpm: 90, meter: [6, 8] }, 'midi')
        ?.beatsPerBar,
      2,
    );
    assert.equal(
      scoreTempoCandidate({ quarterBpm: 180, meter: [2, 2] }, 'midi')?.bpm,
      90,
    );
  });

  it('keeps 3/8 as three beats', () => {
    assert.deepEqual(
      scoreTempoCandidate({ quarterBpm: 60, meter: [3, 8] }, 'midi'),
      {
        source: 'midi',
        bpm: 120,
        beatsPerBar: 3,
        beatUnit: 8,
      },
    );
  });

  it('gives only the tempo without a usable meter', () => {
    assert.deepEqual(scoreTempoCandidate({ quarterBpm: 100 }, 'midi'), {
      source: 'midi',
      bpm: 100,
    });
    assert.deepEqual(
      scoreTempoCandidate({ quarterBpm: 100, meter: [0, 4] }, 'midi'),
      {
        source: 'midi',
        bpm: 100,
      },
    );
  });

  it('gives nothing for a tempo that is not a positive number', () => {
    assert.equal(scoreTempoCandidate({ quarterBpm: 0 }, 'midi'), null);
    assert.equal(scoreTempoCandidate({ quarterBpm: Number.NaN }, 'midi'), null);
  });
});

describe('extractMusicXmlTempo', () => {
  it('reads the first sound tempo and time signature', () => {
    const xml = score(
      `${time(3, 4)}<direction><sound tempo="105"/></direction>`,
      `<direction><sound tempo="80"/></direction>`,
    );

    assert.deepEqual(extractMusicXmlTempo(xml), {
      source: 'musicxml',
      bpm: 105,
      beatsPerBar: 3,
      beatUnit: 4,
    });
  });

  it('reads a tempo given in a later measure', () => {
    const xml = score(time(4, 4), `<sound tempo="96.5"/>`);

    assert.equal(extractMusicXmlTempo(xml)?.bpm, 96.5);
  });

  it('falls back to a metronome mark, dotted ones included', () => {
    const plain = score(
      `${time(4, 4)}<direction><direction-type><metronome><beat-unit>half</beat-unit><per-minute>60</per-minute></metronome></direction-type></direction>`,
    );
    const dotted = score(
      `${time(12, 8)}<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>136</per-minute></metronome></direction-type></direction>`,
    );

    assert.equal(extractMusicXmlTempo(plain)?.bpm, 120);
    assert.deepEqual(extractMusicXmlTempo(dotted), {
      source: 'musicxml',
      bpm: 136,
      beatsPerBar: 4,
      beatUnit: 8,
    });
  });

  it('prefers the sound tempo over the printed mark', () => {
    const xml = score(
      `${time(4, 4)}<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>100</per-minute></metronome></direction-type><sound tempo="98"/></direction>`,
    );

    assert.equal(extractMusicXmlTempo(xml)?.bpm, 98);
  });

  it('skips commented-out markup', () => {
    const xml = score(
      `${time(4, 4)}<!-- <sound tempo="200"/> --><sound tempo="72"/>`,
    );

    assert.equal(extractMusicXmlTempo(xml)?.bpm, 72);
  });

  it('gives nothing for a score without a tempo', () => {
    assert.equal(extractMusicXmlTempo(score(time(4, 4))), null);
    assert.equal(extractMusicXmlTempo('not xml'), null);
  });
});
