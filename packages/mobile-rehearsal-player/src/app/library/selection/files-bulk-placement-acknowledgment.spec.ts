import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { BulkOperationResult } from '../saved-rehearsal-library/library-files-bulk-operations';
import type { BulkAcknowledgment } from './bulk-playback-run';
import { buildBulkPlacementAcknowledgment } from './files-bulk-placement-acknowledgment';

const result = (
  overrides: Partial<BulkOperationResult>,
): BulkOperationResult => ({
  didComplete: true,
  issue: null,
  placedCount: 2,
  previousTree: null,
  skippedCount: 0,
  ...overrides,
});
// Only what undo hands back; the placement operations fill the rest.
const PLACED = { mode: 'move', originals: [] } as unknown as NonNullable<
  BulkOperationResult['placed']
>;
const outcome = (placed?: BulkOperationResult['placed']) => ({
  destinationFolderId: 'archive',
  destinationName: 'Archive',
  mode: 'move' as const,
  result: result({ placed }),
});

describe('buildBulkPlacementAcknowledgment', () => {
  it('says where the items went, opens the folder and undoes the move', async () => {
    const undone: BulkAcknowledgment[] = [];
    const acknowledgment = buildBulkPlacementAcknowledgment({
      onUndone: (next) => undone.push(next),
      outcome: outcome(PLACED),
      showOpen: true,
      undoPlacement: async () => result({}),
    });

    assert.equal(acknowledgment.message, '2 items moved to Archive.');
    assert.deepEqual(acknowledgment.action, {
      folderId: 'archive',
      label: 'Open Archive',
    });
    await acknowledgment.undo?.run();
    assert.deepEqual(undone, [
      { message: 'The change was reversed.', title: 'Undone' },
    ]);
  });

  it('leaves out Open where the folder is shown and Undo with nothing placed', () => {
    const acknowledgment = buildBulkPlacementAcknowledgment({
      onUndone: () => undefined,
      outcome: outcome(),
      showOpen: false,
      undoPlacement: async () => result({}),
    });

    assert.equal(acknowledgment.action, undefined);
    assert.equal(acknowledgment.undo, undefined);
  });
});
