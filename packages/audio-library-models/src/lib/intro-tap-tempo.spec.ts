import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addIntroTap,
  EMPTY_TAP_RUN,
  type IntroTap,
  type IntroTapRun,
  readIntroTaps,
  TAP_WINDOW,
} from './intro-tap-tempo.ts';

const tapAll = (taps: readonly IntroTap[], run: IntroTapRun = EMPTY_TAP_RUN) =>
  taps.reduce(addIntroTap, run);

const steady = (count: number, gapMs: number, fromMs = 0) =>
  Array.from({ length: count }, (_, index) => ({
    atMs: fromMs + index * gapMs,
  }));

describe('tap tempo', () => {
  it('reads 80 BPM from eight steady taps 0.75 s apart', () => {
    const reading = readIntroTaps(tapAll(steady(8, 750)));

    assert.deepEqual(reading, { tapCount: 8, bpm: 80, beatPhaseMs: null });
  });

  it('shows no tempo until the fourth tap', () => {
    const three = readIntroTaps(tapAll(steady(3, 500)));
    const four = readIntroTaps(tapAll(steady(4, 500)));

    assert.equal(three.bpm, null);
    assert.equal(three.tapCount, 3);
    assert.equal(four.bpm, 120);
  });

  it('ignores the late gap after the first tap', () => {
    const taps = [0, 900, 1500, 2100, 2700].map((atMs) => ({ atMs }));

    assert.equal(readIntroTaps(tapAll(taps)).bpm, 100);
  });

  it('takes the median, so one stray tap does not move it', () => {
    const taps = [0, 600, 1200, 1700, 2400, 3000, 3600].map((atMs) => ({
      atMs,
    }));

    assert.equal(readIntroTaps(tapAll(taps)).bpm, 100);
  });

  it('follows the last taps when the user settles on a new tempo', () => {
    const slow = steady(6, 1000);
    const fast = steady(TAP_WINDOW, 500, 5500);
    const reading = readIntroTaps(tapAll([...slow, ...fast]));

    assert.equal(reading.bpm, 120);
    assert.equal(reading.tapCount, 6 + TAP_WINDOW);
  });

  it('starts over after a pause', () => {
    const first = tapAll(steady(6, 500));
    const afterPause = addIntroTap(first, { atMs: 2500 + 1500 });

    assert.equal(afterPause.tapCount, 1);
    assert.equal(readIntroTaps(afterPause).bpm, null);
  });

  it('starts over after a gap longer than the slowest tempo', () => {
    const run = tapAll([{ atMs: 0 }, { atMs: 3500 }]);

    assert.equal(run.tapCount, 1);
  });

  it('ignores a tap that is not after the last one', () => {
    const run = tapAll(steady(3, 500));

    assert.equal(addIntroTap(run, { atMs: 1000 }), run);
  });

  it('keeps the tempo in range', () => {
    assert.equal(readIntroTaps(tapAll(steady(6, 100))).bpm, 300);
  });

  it('gives the track’s own tempo for taps made at another speed', () => {
    // At 0.8× a 100 BPM track's beats come 750 ms apart.
    const taps = steady(8, 750).map((tap) => ({
      ...tap,
      speedMultiplier: 0.8,
    }));

    assert.equal(readIntroTaps(tapAll(taps)).bpm, 100);
  });

  describe('beat phase', () => {
    const along = (offsetsMs: readonly number[]) =>
      offsetsMs.map((offsetMs, index) => ({
        atMs: 10_000 + index * 500,
        trackMs: 1160 + index * 500 + offsetMs,
      }));

    it('finds where the beat falls in the track from taps along with it', () => {
      const reading = readIntroTaps(tapAll(along([0, 0, 0, 0, 0, 0])));

      assert.equal(reading.bpm, 120);
      // Beats at 1160, 1660 … sit 160 ms into each 500 ms beat.
      assert.equal(reading.beatPhaseMs, 160);
    });

    it('averages taps that land a little early or late', () => {
      const reading = readIntroTaps(tapAll(along([-20, 10, 0, 20, -10, 0])));

      assert.ok(
        Math.abs((reading.beatPhaseMs ?? 0) - 160) <= 2,
        `${reading.beatPhaseMs}`,
      );
    });

    it('averages across the beat’s wrap-around', () => {
      // Beats on the grid at 0, 500 …; taps a little either side.
      const taps = [-10, 10, -10, 10, -10, 10].map((offsetMs, index) => ({
        atMs: index * 500,
        trackMs: 2000 + index * 500 + offsetMs,
      }));

      assert.equal(readIntroTaps(tapAll(taps)).beatPhaseMs, 0);
    });

    it('needs four taps made while the track plays', () => {
      const taps = steady(8, 500).map((tap, index) =>
        index < 5 ? tap : { ...tap, trackMs: tap.atMs },
      );

      assert.equal(readIntroTaps(tapAll(taps)).beatPhaseMs, null);
    });
  });
});
