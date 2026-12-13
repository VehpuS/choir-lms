import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveQueueTally } from './save-queue-tally.js';

const file = (
  driveFileId: string,
  sizeBytes?: number,
  alreadyStored = false,
) => ({ alreadyStored, driveFileId, name: `${driveFileId}.mp3`, sizeBytes });

describe('the save tally', () => {
  it('counts stored files as files but not as bytes to download', () => {
    const stored = file('a', 500, true);
    const fresh = file('b', 1000);
    const tally = createSaveQueueTally([stored, fresh], 0);

    tally.startFile(stored);
    tally.keepFile(stored, false);

    const { bytes, snapshot } = tally.read();

    assert.deepEqual(bytes, { done: 0, total: 1000, unknownSizeFiles: 0 });
    assert.equal(snapshot.files.kept, 1);
    assert.equal(snapshot.files.total, 2);
  });

  it('adds bytes as they arrive and names the files downloading', () => {
    const one = file('a', 1000);
    const two = file('b', 3000);
    const tally = createSaveQueueTally([one, two], 0);

    tally.startFile(one);
    tally.startFile(two);
    tally.progressFile(one, 400, 1000);
    tally.progressFile(two, 600, 3000);

    const { bytes, snapshot } = tally.read();

    assert.equal(bytes.done, 1000);
    assert.deepEqual(snapshot.current, ['a.mp3', 'b.mp3']);
    assert.equal(snapshot.files.downloading, 2);
  });

  it('learns a size the library did not have from the download', () => {
    const unknown = file('a');
    const tally = createSaveQueueTally([unknown], 0);

    assert.equal(tally.read().bytes.unknownSizeFiles, 1);
    tally.startFile(unknown);
    tally.progressFile(unknown, 10, 2048);

    assert.deepEqual(tally.read().bytes, {
      done: 10,
      total: 2048,
      unknownSizeFiles: 0,
    });
  });

  it('takes a failed file out of the total so a finished save reaches it', () => {
    const good = file('a', 1000);
    const bad = file('b', 4000);
    const tally = createSaveQueueTally([good, bad], 0);

    tally.startFile(good);
    tally.keepFile(good, false);
    tally.startFile(bad);
    tally.progressFile(bad, 100, 4000);
    tally.failFile(bad, 'not-found', 'Gone');

    const { bytes, snapshot } = tally.read();

    assert.deepEqual(bytes, { done: 1000, total: 1000, unknownSizeFiles: 0 });
    assert.deepEqual(snapshot.failures, [
      {
        driveFileId: 'b',
        message: 'Gone',
        name: 'b.mp3',
        reason: 'not-found',
      },
    ]);
  });

  it('forgets the bytes of a file that goes back to wait for a retry', () => {
    const retried = file('a', 1000);
    const tally = createSaveQueueTally([retried], 0);

    tally.startFile(retried);
    tally.progressFile(retried, 700, 1000);
    tally.cancelFile(retried);

    assert.equal(tally.read().bytes.done, 0);
    assert.equal(tally.read().bytes.total, 1000);
  });

  it('drops files a stopped save never reached from the total', () => {
    const kept = file('a', 1000);
    const left = file('b', 2000);
    const tally = createSaveQueueTally([kept, left], 0);

    tally.startFile(kept);
    tally.keepFile(kept, true);
    tally.dropFile(left);

    const { bytes, snapshot } = tally.read();

    assert.equal(bytes.total, 1000);
    assert.equal(snapshot.files.scoresSkipped, 1);
  });

  it('holds back an estimate while most remaining sizes are unknown', () => {
    const tally = createSaveQueueTally(
      [file('a'), file('b'), file('c', 100)],
      0,
    );

    assert.equal(tally.read().canEstimate, false);
  });
});
