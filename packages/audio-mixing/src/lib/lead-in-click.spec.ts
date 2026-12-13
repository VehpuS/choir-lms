import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LEAD_IN_CLICK_MS, renderLeadInClick } from './lead-in-click.ts';

const peak = (samples: Float32Array) =>
  samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);

describe('renderLeadInClick', () => {
  it('lasts 40 ms at the given sample rate', () => {
    assert.equal(renderLeadInClick(48_000, false).length, 1_920);
    assert.equal(renderLeadInClick(44_100, true).length, 1_764);
    assert.equal(LEAD_IN_CLICK_MS, 40);
  });

  it('starts from silence and peaks within the first 2 ms', () => {
    const click = renderLeadInClick(48_000, true);
    const firstLoud = click.findIndex((value) => Math.abs(value) > 0.5);

    assert.equal(click[0], 0);
    assert.ok(firstLoud > 0 && firstLoud < 96, `peak at sample ${firstLoud}`);
  });

  it('makes the accented click louder than a plain beat', () => {
    const accent = peak(renderLeadInClick(48_000, true));
    const beat = peak(renderLeadInClick(48_000, false));

    assert.ok(accent > 0.9 && accent <= 1);
    assert.ok(beat > 0.6 && beat <= 0.7);
  });

  it('has decayed to silence by its end', () => {
    const click = renderLeadInClick(48_000, false);

    assert.ok(peak(click.subarray(click.length - 96)) < 0.001);
  });
});
