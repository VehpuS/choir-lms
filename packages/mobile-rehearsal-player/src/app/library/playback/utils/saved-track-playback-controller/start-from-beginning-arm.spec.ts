import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PlayableItem } from '@org/audio-library-models';

import {
  armStartFromBeginning,
  disarmStartFromBeginning,
  takeArmedStart,
} from './start-from-beginning-arm';

const item = (id: string) => ({ id }) as PlayableItem;

describe('start from beginning arm', () => {
  it('makes the next resume of the same item a start, once', () => {
    armStartFromBeginning(item('a'));

    assert.equal(takeArmedStart(item('a')), true);
    assert.equal(takeArmedStart(item('a')), false);
  });

  it('is used up by another item and taken off by a seek', () => {
    armStartFromBeginning(item('a'));
    assert.equal(takeArmedStart(item('b')), false);
    assert.equal(takeArmedStart(item('a')), false);

    armStartFromBeginning(item('a'));
    disarmStartFromBeginning();
    assert.equal(takeArmedStart(item('a')), false);
  });
});
