import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getModalEnterAnimation, getModalExitAnimation } from './modal-motion';

describe('web modal motion', () => {
  it('fades and slides in, then out the same way reversed and held', () => {
    assert.deepEqual(getModalEnterAnimation('fade')?.keyframes, [
      { opacity: 0 },
      { opacity: 1 },
    ]);
    assert.deepEqual(getModalExitAnimation('slide')?.keyframes, [
      { transform: 'translateY(0%)' },
      { transform: 'translateY(100%)' },
    ]);
    assert.equal(getModalExitAnimation('slide')?.options.fill, 'forwards');
  });

  it('does not animate a modal that opens at once', () => {
    assert.equal(getModalEnterAnimation('none'), null);
    assert.equal(getModalExitAnimation(undefined), null);
  });
});
