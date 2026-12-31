import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { AgentPermissionOutcome } from './permissions/agent-permission-store';
import { runAgentTool } from './run-agent-tool';
import { AgentToolError, type AgentTool } from './tools/agent-tool';
import type { AgentToolContext } from './tools/agent-tool-context';

const buildContext = (isLoading = false): AgentToolContext => ({
  library: {
    composites: [],
    isLoading,
    loops: [],
    playlists: [],
    sources: [],
    tree: null,
  },
  playback: {
    activePlayableItem: null,
    activePlaylistSession: null,
    isPreparing: false,
    playbackState: undefined,
    progress: { position: 0 },
    shaping: { effective: { pitchSemitones: 0, speedMultiplier: 1 } },
  },
});

const setUp = (outcome: AgentPermissionOutcome, isLoading = false) => {
  const calls: string[] = [];
  const tool: AgentTool = {
    name: 'test',
    description: 'A test tool.',
    inputSchema: {},
    permission: 'add',
    prepare: (input) => {
      calls.push('prepare');

      if (input.bad) {
        throw new AgentToolError('Bad input.');
      }

      return () => {
        calls.push('run');
        return 'done';
      };
    },
    readOnly: false,
  };
  const run = (input: unknown = {}) =>
    runAgentTool({
      getContext: () => buildContext(isLoading),
      input,
      permissions: {
        request: async (permission) => {
          calls.push(`ask:${permission}`);
          return outcome;
        },
      },
      tool,
    });

  return { calls, run };
};

describe('running an agent tool', () => {
  it('checks the input, asks, then runs', async () => {
    const { calls, run } = setUp({ outcome: 'allowed', permission: 'add' });

    assert.equal(await run(undefined), 'done');
    assert.deepEqual(calls, ['prepare', 'ask:add', 'run']);
  });

  it('asks the user nothing for a call that makes no sense', async () => {
    const { calls, run } = setUp({ outcome: 'allowed', permission: 'add' });

    await assert.rejects(run({ bad: true }), /Bad input/);
    assert.deepEqual(calls, ['prepare']);
  });

  it('does nothing without permission, and says which one is missing', async () => {
    const cases = [
      [{ outcome: 'refused', permission: 'look' }, /not allowed .* to see/],
      [{ outcome: 'refused', permission: 'add' }, /not allowed .* to add/],
      [{ outcome: 'dismissed', permission: 'add' }, /without answering/],
    ] as const;

    for (const [outcome, message] of cases) {
      const { calls, run } = setUp(outcome);

      await assert.rejects(run(), message);
      assert.ok(!calls.includes('run'));
    }
  });

  it('answers that the library is loading instead of an empty list', async () => {
    const { calls, run } = setUp(
      { outcome: 'allowed', permission: 'add' },
      true,
    );

    await assert.rejects(run(), /still loading/);
    assert.ok(!calls.includes('run'));
  });
});
