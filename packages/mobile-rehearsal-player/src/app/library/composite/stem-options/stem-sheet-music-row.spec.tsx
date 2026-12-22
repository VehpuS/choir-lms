import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import type { StemSheetMusicModel } from './stem-options-model';
import { StemSheetMusicRow } from './stem-sheet-music-row';

afterEach(cleanup);

const renderRow = (row: StemSheetMusicModel | null) => {
  const opened: StemSheetMusicModel[] = [];

  render(<StemSheetMusicRow onOpen={(next) => opened.push(next)} row={row} />);

  return opened;
};

describe('StemSheetMusicRow', () => {
  it('opens the one file of the stem’s track, naming it', () => {
    const row = {
      kind: 'one',
      label: 'View sheet music',
      sheetMusicId: 's1',
      fileLabel: 'Tenor score',
    } as const;
    const opened = renderRow(row);

    assert.ok(hasRenderedText('Tenor score'));
    fireEvent.press(screen.getByLabelText('View sheet music, Tenor score'));

    assert.deepEqual(opened, [row]);
  });

  it('offers the list when the track has several files', () => {
    const row = {
      kind: 'several',
      label: 'Sheet music (2)',
      count: 2,
    } as const;
    const opened = renderRow(row);

    fireEvent.press(screen.getByLabelText('Sheet music (2)'));

    assert.deepEqual(opened, [row]);
  });

  it('shows nothing when the track has no sheet music', () => {
    renderRow(null);

    assert.equal(screen.queryByRole('button'), null);
  });
});
