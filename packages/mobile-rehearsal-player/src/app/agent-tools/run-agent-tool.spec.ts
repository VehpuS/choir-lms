import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { delay } from 'es-toolkit';

import type { AgentPermission } from './permissions/agent-permission-model';
import type { AgentPermissionOutcome } from './permissions/agent-permission-store';
import { createTurns, runAgentTool } from './run-agent-tool';
import { AgentToolError, type AgentTool } from './tools/agent-tool';
import { buildAgentContext } from './tools/agent-context-fixture';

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
      getContext: () => buildAgentContext({ library: { isLoading } }),
      input,
      permissions: {
        request: async (permission) => {
          calls.push(`ask:${permission}`);
          return outcome;
        },
      },
      takeTurn: createTurns(),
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

  it('runs what adds one at a time, and lets a pause through', async () => {
    const takeTurn = createTurns();
    const finished: string[] = [];
    const run = (name: string, permission: AgentPermission, wait: number) =>
      runAgentTool({
        getContext: () => buildAgentContext(),
        input: {},
        permissions: {
          request: async () => ({ outcome: 'allowed', permission }),
        },
        takeTurn,
        tool: {
          name,
          description: '',
          inputSchema: {},
          permission,
          prepare: () => async () => {
            await delay(wait);
            finished.push(name);

            if (name === 'fails') {
              throw new AgentToolError('No.');
            }
          },
          readOnly: false,
        },
      });

    await Promise.allSettled([
      run('fails', 'add', 20),
      run('second', 'add', 0),
      run('pause', 'look', 0),
    ]);

    assert.deepEqual(finished, ['pause', 'fails', 'second']);
  });
});
