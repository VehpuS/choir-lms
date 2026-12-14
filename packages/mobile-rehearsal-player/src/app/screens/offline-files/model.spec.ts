import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { OfflineFileRow } from '../../library/offline/offline-storage-model';
import {
  getAutomaticUsageLabel,
  getClearAllConfirmation,
  getKeptUsageLabel,
  getPartialUsageLabel,
  getSummaryLines,
  getRemoveSelectionConfirmation,
} from './model.js';

const MEGABYTE = 1024 * 1024;
const row = (overrides: Partial<OfflineFileRow>): OfflineFileRow => ({
  driveFileId: 'a',
  kept: false,
  name: 'A',
  sizeBytes: MEGABYTE,
  touchedAt: 1,
  ...overrides,
});

describe('offline files copy', () => {
  it('reads the automatic cache against its size and the kept total apart', () => {
    const summary = {
      automaticBytes: 4 * MEGABYTE,
      budgetBytes: 250 * MEGABYTE,
      keptBytes: 300 * MEGABYTE,
    };

    assert.equal(getAutomaticUsageLabel(summary), '4.0 MB of 250 MB');
    assert.equal(getKeptUsageLabel(summary), '300 MB kept');
    assert.equal(
      getPartialUsageLabel(12 * MEGABYTE),
      'Part-way downloads: 12 MB',
    );
    assert.deepEqual(
      getSummaryLines(summary, { isNotPersistent: false, partialBytes: 0 }),
      ['Automatic cache: 4.0 MB of 250 MB', '300 MB kept'],
    );
    assert.equal(
      getSummaryLines(summary, {
        isNotPersistent: false,
        partialBytes: 12 * MEGABYTE,
      })[2],
      'Part-way downloads: 12 MB',
    );
    assert.equal(
      getAutomaticUsageLabel({ ...summary, budgetBytes: 1024 * MEGABYTE }),
      '4.0 MB of 1 GB',
    );
  });

  it('names the count, the size freed and any kept files being removed', () => {
    const content = getRemoveSelectionConfirmation([
      row({ kept: true }),
      row({ driveFileId: 'b' }),
    ]);

    assert.equal(content.title, 'Remove 2 files from offline?');
    assert.match(content.message, /frees 2\.0 MB/);
    assert.match(content.message, /including 1 file you kept offline/);
    assert.match(content.message, /Kept files will stream again/);
  });

  it('counts a track’s nested scores once in the size freed', () => {
    const shared = row({ driveFileId: 'score', sizeBytes: 1024 * 1024 });
    const { message } = getRemoveSelectionConfirmation([
      row({ driveFileId: 'a', scores: [shared], sizeBytes: 1024 * 1024 }),
      row({ driveFileId: 'b', scores: [shared], sizeBytes: 1024 * 1024 }),
    ]);

    assert.match(message, /frees 3\.0 MB/);
  });

  it('keeps the plain streaming note when no kept file is selected', () => {
    const { message } = getRemoveSelectionConfirmation([row({})]);

    assert.doesNotMatch(message, /kept/);
    assert.match(message, /play or keep them offline/);
  });

  it('says clear all includes kept files', () => {
    assert.match(
      getClearAllConfirmation([row({})]).message,
      /including files you kept offline/,
    );
  });
});

describe('getClearAllConfirmation with prepared composites', () => {
  it('says the prepared audio goes too and that composites stay', () => {
    const content = getClearAllConfirmation([], {
      count: 2,
      totalBytes: 4_000_000,
    });

    assert.match(
      content.message,
      /^This removes the prepared audio of 2 composites/,
    );
    assert.match(content.message, /Composites, tracks and recordings stay/);
  });

  it('adds the prepared audio after the files', () => {
    const content = getClearAllConfirmation(
      [{ driveFileId: 'a', sizeBytes: 1_000_000 } as never],
      { count: 1, totalBytes: 1_000_000 },
    );

    assert.match(
      content.message,
      /1 file .*It also removes the prepared audio of 1 composite /,
    );
  });

  it('is unchanged without prepared audio', () => {
    const content = getClearAllConfirmation([
      { driveFileId: 'a', sizeBytes: 1_000_000 } as never,
    ]);

    assert.doesNotMatch(content.message, /prepared/);
  });
});

describe('getClearAllConfirmation with audio prepared for listening', () => {
  it('says that audio goes too and that the tracks stay', () => {
    const content = getClearAllConfirmation(
      [],
      { count: 0, totalBytes: 0 },
      { count: 3, totalBytes: 48_000_000 },
    );

    assert.match(
      content.message,
      /^This removes the audio prepared for listening of 3 tracks/,
    );
    assert.match(content.message, /The tracks stay/);
  });

  it('comes after the prepared composites', () => {
    const content = getClearAllConfirmation(
      [],
      { count: 1, totalBytes: 4_000_000 },
      { count: 1, totalBytes: 16_000_000 },
    );

    assert.match(
      content.message,
      /1 composite .*It also removes the audio prepared for listening of 1 track /,
    );
  });
});
