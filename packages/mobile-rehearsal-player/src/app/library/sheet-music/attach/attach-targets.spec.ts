import type { SheetMusicSource } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { attachToTargets } from './attach-to-targets.js';
import {
  buildAttachTargets,
  countAttachTargets,
  describeAttachResult,
  filterAttachTargets,
  type AttachTarget,
} from './attach-targets.js';

const sourceOf = (fileId: string): SheetMusicSource => ({
  addedAt: '2027-01-01T10:00:00.000Z',
  format: 'pdf',
  id: `link-${fileId}`,
  label: 'Kyrie',
  location: { fileId, kind: 'drive', name: 'Kyrie.pdf' },
});
const KYRIE = sourceOf('kyrie');
const TRACK: AttachTarget = { id: 't', kind: 'track', name: 'Alto' };
const COMPOSITE: AttachTarget = { id: 'c', kind: 'composite', name: 'Mix' };

describe('buildAttachTargets', () => {
  it('lists tracks and composites by name, with why some can’t be chosen', () => {
    const targets = buildAttachTargets({
      composites: [{ id: 'mix', name: 'Full mix' }],
      source: KYRIE,
      tracks: [
        { id: 'tenor', name: 'Tenor' },
        // The same file under another name and id.
        {
          id: 'alto',
          name: 'alto',
          sheetMusic: [{ ...KYRIE, id: 'other', label: 'Mine' }],
        },
        {
          id: 'bass',
          name: 'Bass',
          sheetMusic: Array.from({ length: 10 }, (_, index) =>
            sourceOf(`file-${index}`),
          ),
        },
      ],
    });

    assert.deepEqual(targets, [
      {
        id: 'alto',
        kind: 'track',
        name: 'alto',
        refusal: { hasFile: true, reason: 'Already has it' },
      },
      {
        id: 'bass',
        kind: 'track',
        name: 'Bass',
        refusal: { hasFile: false, reason: 'Full: it has 10 already' },
      },
      { id: 'mix', kind: 'composite', name: 'Full mix' },
      { id: 'tenor', kind: 'track', name: 'Tenor' },
    ]);
  });

  it('leaves out an adjusted track, which reads its original’s list', () => {
    assert.deepEqual(
      buildAttachTargets({
        composites: [],
        source: KYRIE,
        tracks: [
          {
            adjustment: {} as never,
            id: 'slow',
            name: 'Alto, slower',
          },
        ],
      }),
      [],
    );
  });

  it('finds a track by part of its name', () => {
    assert.deepEqual(filterAttachTargets([TRACK, COMPOSITE], ' AL '), [TRACK]);
  });
});

describe('countAttachTargets', () => {
  it('names what was chosen', () => {
    assert.equal(countAttachTargets([TRACK]), '1 track');
    assert.equal(
      countAttachTargets([TRACK, TRACK, COMPOSITE]),
      '2 tracks and 1 composite',
    );
  });
});

describe('attachToTargets', () => {
  it('goes on after one that fails, and says which', async () => {
    const other: AttachTarget = { id: 'u', kind: 'track', name: 'Bass' };
    const result = await attachToTargets([TRACK, other, COMPOSITE], {
      toComposite: () => Promise.reject(new Error('full')),
      toTrack: async (id) => id === 't',
    });

    assert.deepEqual(result, { added: [TRACK], failed: [other, COMPOSITE] });
    assert.deepEqual(describeAttachResult('Kyrie', result), {
      message: 'Kyrie was added to 1 track. Bass, Mix could not be changed.',
      title: 'Sheet music added',
    });
    assert.equal(
      describeAttachResult('Kyrie', { added: [], failed: [TRACK] }).title,
      'Nothing added',
    );
  });
});
