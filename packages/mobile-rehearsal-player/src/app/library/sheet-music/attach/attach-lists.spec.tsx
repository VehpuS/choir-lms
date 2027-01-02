import type { SheetMusicSource } from '@org/audio-library-models';
import { cleanup, fireEvent, render } from '@testing-library/react-native/pure';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { AttachTargetList } from './attach-target-list';
import type { AttachTarget } from './attach-targets';
import { LibraryScoreList } from './library-score-list';

const source = (fileId: string, label: string): SheetMusicSource => ({
  addedAt: '2027-01-01T10:00:00.000Z',
  format: 'pdf',
  id: `saved-${fileId}`,
  label,
  location: { fileId, kind: 'drive', name: `${label}.pdf` },
});

describe('AttachTargetList', () => {
  afterEach(cleanup);

  it('ticks a track or composite, but not one that has the file', async () => {
    const toggled: string[] = [];
    const targets: AttachTarget[] = [
      { id: 'alto', kind: 'track', name: 'Alto' },
      {
        id: 'bass',
        kind: 'track',
        name: 'Bass',
        refusal: { hasFile: true, reason: 'Already has it' },
      },
      { id: 'mix', kind: 'composite', name: 'Full mix' },
    ];
    const view = await render(
      <AttachTargetList
        chosen={new Set(['track:alto'])}
        isDisabled={false}
        onToggle={({ id }) => toggled.push(id)}
        query=""
        targets={targets}
      />,
    );

    await fireEvent.press(view.getByLabelText('Alto'));
    await fireEvent.press(view.getByLabelText('Full mix, Composite'));
    assert.equal(
      view.getByLabelText('Bass, Already has it').props['aria-disabled'],
      true,
    );

    assert.deepEqual(toggled, ['alto', 'mix']);
  });
});

describe('LibraryScoreList', () => {
  afterEach(cleanup);

  it('adds the score that was tapped, unless the track has its file', async () => {
    const picked: string[] = [];
    const kyrie = source('kyrie', 'Kyrie');
    const gloria = source('gloria', 'Gloria');
    const view = await render(
      <LibraryScoreList
        existingSources={[{ ...kyrie, id: 'own', label: 'My Kyrie' }]}
        isDisabled={false}
        onPick={({ source: { label } }) => picked.push(label)}
        placement={{ fileLinks: [], folders: [] }}
        saved={[kyrie, gloria].map((saved) => ({
          createdAt: saved.addedAt,
          id: saved.id,
          source: saved,
        }))}
      />,
    );

    assert.equal(
      view.getByLabelText('Kyrie, Already added as My Kyrie.').props[
        'aria-disabled'
      ],
      true,
    );
    await fireEvent.press(view.getByLabelText('Gloria, PDF'));

    assert.deepEqual(picked, ['Gloria']);
  });
});
