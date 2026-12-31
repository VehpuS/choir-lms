import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AGENT_TOOLS } from './index';
import { AGENT_TOOL_NAMES } from './tool-names';

describe('the tools the page offers', () => {
  it('are the planned ones and no other', () => {
    assert.deepEqual(
      AGENT_TOOLS.map(({ name }) => name),
      [...AGENT_TOOL_NAMES],
    );
  });

  it('ask for the second permission wherever they save something', () => {
    assert.deepEqual(
      AGENT_TOOLS.filter(({ permission }) => permission === 'add').map(
        ({ name }) => name,
      ),
      ['create_loop', 'add_markers', 'create_playlist', 'add_to_playlist'],
    );
  });
});
