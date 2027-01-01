import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native/pure';
import { useState } from 'react';

import { hasRenderedText } from '../../../../../test-support/rendered-text';
import {
  setTestWindowSize,
  TEST_TALL_WINDOW,
} from '../../../../../test-support/window-size';
import type { FolderBrowserSource } from '../model/types';
import {
  FolderItemPickerPanel,
  type FolderItemPickerPanelProps,
} from './item-picker-panel';

type File = { format: 'pdf' | 'docx'; id: string };

const ROOT = { id: 'root', name: 'My Drive', rootId: 'root' };

const SOURCE: FolderBrowserSource<File> = {
  classifyFailure: () => 'unavailable',
  list: async (folder) =>
    folder.id === 'root'
      ? {
          entries: [
            { id: 'scores', kind: 'folder', name: 'Scores' },
            {
              id: 'kyrie',
              item: { format: 'pdf', id: 'kyrie' },
              kind: 'item',
              name: 'Kyrie.pdf',
            },
            {
              id: 'gloria',
              item: { format: 'pdf', id: 'gloria' },
              kind: 'item',
              name: 'Gloria.pdf',
            },
            {
              id: 'notes',
              item: { format: 'docx', id: 'notes' },
              kind: 'item',
              name: 'Notes.docx',
            },
          ],
        }
      : { entries: [] },
  pathTo: async () => [],
  roots: [ROOT],
};

// Search history lives in device storage, which needs a browser `window` under
// node; an in-memory store stands in.
const createMemoryStorage = () => {
  const values = new Map<string, string>();

  return {
    getItem: async (key: string) => values.get(key) ?? null,
    removeItem: async (key: string) => {
      values.delete(key);
    },
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
  };
};

const Harness = ({
  onPick,
}: {
  onPick: FolderItemPickerPanelProps<File>['onPick'];
}) => {
  const [storage] = useState(createMemoryStorage);

  return (
    <FolderItemPickerPanel
      accept={(file) =>
        file.id === 'gloria' ? { reason: 'Already added' } : true
      }
      emptyMessage="No sheet music in this folder."
      hiddenItemsNote="Only PDF files are shown."
      isListed={(file) => file.format === 'pdf'}
      onCancel={() => undefined}
      onPick={onPick}
      rootEyebrow="Google Drive"
      searchEverywhereLabel="all of Drive"
      searchHistoryStorage={storage}
      source={SOURCE}
    />
  );
};

describe('FolderItemPickerPanel', () => {
  beforeEach(() => setTestWindowSize(TEST_TALL_WINDOW));
  afterEach(cleanup);

  it('lists folders and usable items, and says which are hidden', async () => {
    render(<Harness onPick={() => undefined} />);
    await waitFor(() => screen.getByLabelText('Kyrie.pdf'));

    assert.ok(screen.getByLabelText('Open folder Scores'));
    assert.equal(screen.queryByLabelText('Notes.docx'), null);
    assert.ok(hasRenderedText('Only PDF files are shown.'));
    assert.ok(screen.getByLabelText('Cancel'));
  });

  it('picks an accepted item with one tap', async () => {
    const picked: string[] = [];

    render(<Harness onPick={(file) => void picked.push(file.id)} />);
    fireEvent.press(await waitFor(() => screen.getByLabelText('Kyrie.pdf')));

    assert.deepEqual(picked, ['kyrie']);
  });

  it('says why a picked item could not be used', async () => {
    render(<Harness onPick={async () => ({ reason: 'Not added' })} />);
    fireEvent.press(await waitFor(() => screen.getByLabelText('Kyrie.pdf')));

    await waitFor(() => assert.ok(hasRenderedText('Not added')));
  });

  it('refuses an item with its reason, and drops it on leaving the folder', async () => {
    const picked: string[] = [];

    render(<Harness onPick={(file) => void picked.push(file.id)} />);
    fireEvent.press(await waitFor(() => screen.getByLabelText('Gloria.pdf')));

    assert.deepEqual(picked, []);
    assert.ok(hasRenderedText('Already added'));

    fireEvent.press(screen.getByLabelText('Open folder Scores'));
    await waitFor(() =>
      assert.ok(hasRenderedText('No sheet music in this folder.')),
    );
    assert.equal(hasRenderedText('Already added'), false);
  });
});
