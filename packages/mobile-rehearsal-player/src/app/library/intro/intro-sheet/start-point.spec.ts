import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  clampTrimMs,
  formatNudge,
  formatTrimMs,
  trimFromRatio,
  trimWindowMs,
} from './start-point';

describe('the intro start point', () => {
  it('stays between 0 and a second before the end', () => {
    assert.equal(clampTrimMs(-20, 60_000), 0);
    assert.equal(clampTrimMs(59_500, 60_000), 59_000);
    assert.equal(clampTrimMs(1160.4, 60_000), 1160);
    assert.equal(clampTrimMs(300, 800), 0);
  });

  it('shows the first 10 s, or 5 s past a later point', () => {
    assert.equal(trimWindowMs(180_000), 10_000);
    assert.equal(trimWindowMs(180_000, 8200), 14_000);
    assert.equal(trimWindowMs(6000), 6000);
  });

  it('turns a dragged place into a point on the 10 ms grid', () => {
    assert.equal(trimFromRatio(0.1163, 10_000, 180_000), 1160);
    assert.equal(trimFromRatio(1.4, 10_000, 180_000), 10_000);
    assert.equal(trimFromRatio(1, 6000, 6000), 5000);
    assert.equal(trimFromRatio(-0.2, 10_000, 180_000), 0);
  });

  it('says where the track starts', () => {
    assert.equal(formatTrimMs(1160), 'Starts at 1.160 s');
    assert.equal(formatTrimMs(0), 'Starts at the beginning');
    assert.equal(formatNudge(-100), '−100 ms');
    assert.equal(formatNudge(10), '+10 ms');
  });
});
