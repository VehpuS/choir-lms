import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createCompositeSource,
  type PlayableItem,
} from '@org/audio-library-models';

import { PLAYABLE_SOURCE } from '../../../test-utils/library-test-fixtures.js';
import { isActiveCompositeDeleted } from './pause-when-deleted';

type ActiveItem = Pick<PlayableItem, 'kind' | 'source' | 'sourceId'>;

const COMPOSITE_SOURCE = createCompositeSource({
  createdAt: '2026-05-10T10:00:00.000Z',
  id: 'c1',
  markers: [],
  name: 'Kyrie mix',
});
const COMPOSITE_ITEM: ActiveItem = {
  kind: 'composite',
  source: COMPOSITE_SOURCE,
  sourceId: 'c1',
};

describe('isActiveCompositeDeleted', () => {
  it('is true when the playing composite left the list', () => {
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: COMPOSITE_ITEM,
        currentIds: ['c2'],
        previousIds: ['c1', 'c2'],
      }),
      true,
    );
  });

  it("is true when the playing loop's composite left the list", () => {
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: { kind: 'loop', source: COMPOSITE_SOURCE, sourceId: 'c1' },
        currentIds: [],
        previousIds: ['c1'],
      }),
      true,
    );
  });

  it('is false while the composite is still there', () => {
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: COMPOSITE_ITEM,
        currentIds: ['c1'],
        previousIds: ['c1'],
      }),
      false,
    );
  });

  it('is false before the first read has listed the composite', () => {
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: COMPOSITE_ITEM,
        currentIds: [],
        previousIds: [],
      }),
      false,
    );
  });

  it('is false for a track or nothing playing', () => {
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: { kind: 'track', source: PLAYABLE_SOURCE, sourceId: 'c1' },
        currentIds: [],
        previousIds: ['c1'],
      }),
      false,
    );
    assert.equal(
      isActiveCompositeDeleted({
        activeItem: null,
        currentIds: [],
        previousIds: ['c1'],
      }),
      false,
    );
  });
});
