import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { debugLogId } from '../../components/debug-log/debug-log-core';
import { runWithDriveImportLog } from './drive-import-debug-log';
import type { DriveImportExecutionResult } from './drive-import-executor';
import type { DriveImportPlan } from './drive-import-planner';
import {
  createDriveImportCompletionSummary,
  type DriveImportOutcome,
} from './drive-import-status';

const plan: DriveImportPlan = {
  destinationFolderId: 'library-destination',
  folders: [],
  mode: 'preserve-structure',
  summary: {
    alreadyPresentTracks: 1,
    foldersToCreate: 2,
    newTracks: 3,
    reusableTracks: 0,
    tracksToImport: 4,
    unsupportedFiles: 1,
  },
  tracks: [],
  unsupportedSources: [],
};

const outcomes: DriveImportOutcome[] = [
  {
    itemId: 'source-alto',
    itemKind: 'source',
    itemName: 'Alto Part',
    status: 'created',
  },
  {
    errorMessage: 'Could not read "Alto Part 2" (403)',
    itemId: 'source-alto-2',
    itemKind: 'source',
    itemName: 'Alto Part 2',
    status: 'failed',
  },
];
const result: DriveImportExecutionResult = {
  outcomes,
  summary: createDriveImportCompletionSummary(outcomes),
};

const setup = () => {
  const clock = { now: 1000 };
  const events: Array<{ area: string; event: string; data?: unknown }> = [];

  return {
    clock,
    dependencies: {
      now: () => clock.now,
      record: (area: string, event: string, data?: unknown) =>
        events.push({ area, event, data }),
    },
    events,
  };
};

describe('runWithDriveImportLog', () => {
  it('writes the plan, then how the import ended, without any names', async () => {
    const { clock, dependencies, events } = setup();

    const returned = await runWithDriveImportLog(
      plan,
      async () => {
        clock.now = 3500;

        return result;
      },
      dependencies,
    );

    assert.equal(returned, result);
    assert.deepEqual(events[0], {
      area: 'drive-import',
      event: 'import-started',
      data: { mode: 'preserve-structure', ...plan.summary },
    });
    assert.deepEqual(events[1], {
      area: 'drive-import',
      event: 'import-finished',
      data: {
        counts: result.summary.counts,
        failures: [
          {
            error: 'Could not read "…name…" (403)',
            item: debugLogId('source-alto-2'),
            kind: 'source',
          },
        ],
        ms: 2500,
        status: 'partial-failure',
      },
    });
    assert.ok(!JSON.stringify(events).includes('Alto Part'));
  });

  it('writes a failed import and still throws its error', async () => {
    const { dependencies, events } = setup();

    await assert.rejects(
      runWithDriveImportLog(
        plan,
        async () => {
          throw new Error('storage full');
        },
        dependencies,
      ),
      /storage full/,
    );
    assert.deepEqual(events[1], {
      area: 'drive-import',
      event: 'import-failed',
      data: { error: 'storage full', ms: 0 },
    });
  });
});
