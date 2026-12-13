import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAudioSource } from '@org/audio-library-models';

import { shouldReportScoreIssue } from './reported-score-issues.js';

const createStorage = () => {
  const items = new Map<string, string>();

  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const source = (scoreIds: string[]) =>
  ({
    driveFileId: 'track',
    sheetMusic: scoreIds.map((fileId) => ({
      location: { fileId, kind: 'drive' },
    })),
  }) as unknown as DriveAudioSource;

describe('reporting sheet music that could not be kept', () => {
  it('reports it once per track and set of score files, not at every launch', () => {
    const storage = createStorage();

    assert.equal(shouldReportScoreIssue(source(['s1']), storage), true);
    assert.equal(shouldReportScoreIssue(source(['s1']), storage), false);
    // New sheet music is news again.
    assert.equal(shouldReportScoreIssue(source(['s1', 's2']), storage), true);
  });

  it('reports every time where nothing can be remembered', () => {
    assert.equal(shouldReportScoreIssue(source(['s1']), null), true);
    assert.equal(shouldReportScoreIssue(source(['s1']), null), true);
  });
});
