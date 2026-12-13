import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeSaveFinish,
  describeSaveIndicator,
  describeSaveProgress,
  formatTimeLeft,
  getSaveProgressPercent,
} from './save-progress-labels.js';
import type { SaveQueueSnapshot } from './save-queue-types.js';

const MB = 1024 * 1024;

const snapshot = (
  overrides: Partial<SaveQueueSnapshot> = {},
): SaveQueueSnapshot => ({
  bytes: { done: 0, total: 0, unknownSizeFiles: 0 },
  current: [],
  failures: [],
  files: { downloading: 0, failed: 0, kept: 0, scoresSkipped: 0, total: 0 },
  scoresSkippedFileIds: [],
  startedAt: 0,
  status: 'running',
  ...overrides,
});

describe('the time left', () => {
  it('reads in minutes, then hours', () => {
    assert.deepEqual([20, 240, 3600, 4800].map(formatTimeLeft), [
      'Less than a minute left',
      'About 4 min left',
      'About 1 h left',
      'About 1 h 20 min left',
    ]);
  });
});

describe('a running save', () => {
  it('shows files and bytes, the time left and what is downloading', () => {
    const lines = describeSaveProgress(
      snapshot({
        bytes: { done: 512 * MB, total: 1536 * MB, unknownSizeFiles: 0 },
        bytesPerSecond: 2.1 * MB,
        current: ['Alto.mp3', 'Bass.mp3', 'Tenor.mp3'],
        files: {
          downloading: 3,
          failed: 2,
          kept: 120,
          scoresSkipped: 0,
          total: 536,
        },
        secondsLeft: 480,
      }),
    );

    assert.deepEqual(lines, {
      accessibilityValue: '33 percent, 122 of 536 files',
      counts: '122 of 536 files · 512 MB of 1.5 GB',
      current: 'Now: Alto.mp3, Bass.mp3 +1',
      failed: '2 failed',
      paused: null,
      percent: 33,
      timing: 'About 8 min left · 2.1 MB/s',
    });
  });

  it('says "at least" while some sizes are unknown', () => {
    assert.equal(
      describeSaveProgress(
        snapshot({
          bytes: { done: 0, total: 10 * MB, unknownSizeFiles: 1 },
          files: {
            downloading: 0,
            failed: 0,
            kept: 0,
            scoresSkipped: 0,
            total: 2,
          },
        }),
      ).counts,
      '0 of 2 files · 0 B of at least 10 MB',
    );
  });

  it('counts files when there is nothing to download', () => {
    const pinOnly = snapshot({
      files: { downloading: 0, failed: 0, kept: 3, scoresSkipped: 0, total: 4 },
    });

    assert.equal(getSaveProgressPercent(pinOnly), 75);
    assert.equal(describeSaveProgress(pinOnly).counts, '3 of 4 files');
  });
});

describe('the progress share', () => {
  it('counts files while a size is unknown, so it never reads as done early', () => {
    assert.equal(
      getSaveProgressPercent(
        snapshot({
          bytes: { done: 5 * MB, total: 5 * MB, unknownSizeFiles: 1 },
          files: {
            downloading: 1,
            failed: 1,
            kept: 4,
            scoresSkipped: 0,
            total: 6,
          },
        }),
      ),
      83,
    );
  });

  it('stays below 100 until every file is settled', () => {
    assert.equal(
      getSaveProgressPercent(
        snapshot({
          bytes: { done: 10 * MB, total: 10 * MB, unknownSizeFiles: 0 },
          files: {
            downloading: 1,
            failed: 0,
            kept: 1,
            scoresSkipped: 0,
            total: 2,
          },
        }),
      ),
      99,
    );
  });
});

describe('the end of a save', () => {
  it('says everything was kept', () => {
    assert.deepEqual(
      describeSaveFinish(
        snapshot({
          files: {
            downloading: 0,
            failed: 0,
            kept: 4,
            scoresSkipped: 0,
            total: 4,
          },
          status: 'finished',
        }),
      ),
      { message: '4 files kept offline.', title: 'Kept offline' },
    );
  });

  it('names failed files with the reason', () => {
    const finish = describeSaveFinish(
      snapshot({
        failures: [{ driveFileId: 'x', name: 'Gone.mp3', reason: 'not-found' }],
        files: {
          downloading: 0,
          failed: 1,
          kept: 2,
          scoresSkipped: 1,
          total: 3,
        },
        status: 'finished',
      }),
    );

    assert.equal(finish.title, 'Some files were not kept');
    assert.equal(
      finish.message,
      '2 files kept offline. Not kept: Gone.mp3 (not found in Google Drive). Sheet music for 1 file could not be kept.',
    );
  });

  it('counts failures past the fifth', () => {
    const failures = Array.from({ length: 7 }, (_, index) => ({
      driveFileId: `f${index}`,
      name: `f${index}`,
      reason: 'other' as const,
    }));

    assert.match(
      describeSaveFinish(
        snapshot({
          failures,
          files: {
            downloading: 0,
            failed: 7,
            kept: 0,
            scoresSkipped: 0,
            total: 7,
          },
          status: 'finished',
        }),
      ).message,
      /f4 \(could not be downloaded\), and 2 files more\.$/,
    );
  });

  it('explains a stop and how to get the rest', () => {
    const stopped = (stopReason: SaveQueueSnapshot['stopReason']) =>
      describeSaveFinish(
        snapshot({
          files: {
            downloading: 0,
            failed: 0,
            kept: 2,
            scoresSkipped: 0,
            total: 9,
          },
          status: 'stopped',
          stopReason,
        }),
      );

    assert.deepEqual(stopped('user'), {
      message:
        '2 of 9 files kept offline. Stopped. Keep offline again to get the rest: kept files are skipped.',
      title: 'Save stopped',
    });
    assert.equal(stopped('session').title, 'Save stopped early');
    assert.match(stopped('session').message, /Reconnect/);
  });
});

describe('a paused save', () => {
  it('says why it waits, in the view and in the shell indicator', () => {
    const paused = snapshot({
      files: {
        downloading: 0,
        failed: 0,
        kept: 12,
        scoresSkipped: 0,
        total: 40,
      },
      pauseReason: 'session',
      status: 'paused',
    });

    assert.equal(
      describeSaveProgress(paused).paused,
      'Paused: your Google Drive session ended. Reconnect to go on.',
    );
    assert.equal(
      describeSaveIndicator(paused).text,
      'Paused: reconnect Google Drive · 12 of 40',
    );
    assert.equal(
      describeSaveIndicator({
        ...paused,
        pauseReason: undefined,
        status: 'running',
      }).text,
      'Saving offline · 12 of 40',
    );
    assert.equal(
      describeSaveIndicator(
        { ...paused, pauseReason: undefined, status: 'running' },
        { resumed: true },
      ).text,
      'Resumed saving offline · 12 of 40',
    );
    assert.equal(
      describeSaveIndicator({ ...paused, pauseReason: 'user' }).text,
      'Paused · 12 of 40',
    );
    assert.equal(
      describeSaveProgress({ ...paused, pauseReason: 'user' }).paused,
      'Paused. Kept files stay kept; “Resume” goes on from here.',
    );
  });
});
