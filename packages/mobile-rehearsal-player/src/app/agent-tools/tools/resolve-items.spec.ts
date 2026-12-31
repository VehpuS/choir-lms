import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildMockComposite,
  buildMockLoop,
} from '../../../test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../../test-support/mock-library/mock-library-fixtures';
import { buildAgentContext } from './agent-context-fixture';
import { agentItemRefs } from './item-refs';
import { resolveItems } from './resolve-items';

const alto = buildMockSource('Kyrie alto');
const tenor = buildMockSource('Kyrie tenor');
const loop = buildMockLoop(alto, 'Opening');
const mix = buildMockComposite('Opening', [{ source: alto }]);
const warmups = buildMockPlaylist('Warmups');
const { library } = buildAgentContext({
  library: {
    composites: [mix],
    loops: [loop],
    playlists: [warmups],
    sources: [alto, tenor],
  },
});
const loopRef = agentItemRefs.refFor('loop', loop.id);

describe('finding the items an agent names', () => {
  it('takes a ref, or a name whatever its case', () => {
    assert.deepEqual(
      resolveItems(library, [loopRef, 'kyrie ALTO'], ['track', 'loop']).map(
        ({ id }) => id,
      ),
      [loop.id, alto.id],
    );
  });

  it('answers a name that fits two items with both', () => {
    assert.throws(
      () => resolveItems(library, ['Opening'], ['loop', 'composite']),
      new RegExp(
        `more than one item: ${loopRef} \\(loop "Opening", of Kyrie alto\\); composite-\\d+`,
      ),
    );
  });

  it('settles a shared name by the kinds the tool takes', () => {
    assert.equal(resolveItems(library, ['Opening'], ['loop'])[0]?.id, loop.id);
  });

  it('names everything that is wrong in one answer', () => {
    assert.throws(
      () => resolveItems(library, ['Kyrie', 'Warmups', 'Gloria'], ['track']),
      ({ message }: Error) =>
        /exactly "Kyrie". Similar: track-\d+ .*; track-\d+/.test(message) &&
        /"Warmups" is a playlist, and this takes only tracks/.test(message) &&
        /called "Gloria"/.test(message) &&
        message.endsWith('Nothing was done.'),
    );
  });

  it('says when an item has left the library', () => {
    const gone = agentItemRefs.refFor('track', 'removed');

    assert.throws(
      () => resolveItems(library, [gone], ['track']),
      /no longer in the library/,
    );
  });
});
