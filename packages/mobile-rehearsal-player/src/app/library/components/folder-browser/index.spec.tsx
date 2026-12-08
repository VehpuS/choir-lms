import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { RehearsalLibraryFileTree } from '@org/audio-library-models';
import { useState } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import {
  setTestWindowSize,
  TEST_TALL_WINDOW,
} from '../../../../test-support/window-size';
import { FolderBrowser, useFolderBrowser } from './index';
import type {
  FolderBrowserListingMode,
  FolderBrowserSource,
} from './model/types';
import { createLibraryFolderSource } from './sources/library-folder-source';

const folder = (id: string, name: string, parentFolderId: string | null) => ({
  createdAt: '2026-12-08T00:00:00.000Z',
  id,
  name,
  parentFolderId,
});

const TREE: RehearsalLibraryFileTree = {
  fileLinks: [],
  folders: [
    folder('root', 'Library', null),
    folder('choir', 'Choir', 'root'),
    folder('spring', 'Spring', 'choir'),
  ],
  rootFolderId: 'root',
  version: 1,
};

type Item = string;

const LIBRARY = createLibraryFolderSource<Item>({
  listItems: (folderId) =>
    folderId === 'choir' ? [{ id: 'ave', item: 'ave', name: 'Ave verum' }] : [],
  tree: TREE,
});
const BROWSE: FolderBrowserListingMode<Item> = { kind: 'browse' };

// Recent search terms live in device storage, which needs a browser `window`
// under node; an in-memory store stands in.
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
  mode = BROWSE,
  onPressItem,
  onReconnect,
  source = LIBRARY,
}: {
  mode?: FolderBrowserListingMode<Item>;
  onPressItem?: (id: string) => void;
  onReconnect?: () => void;
  source?: FolderBrowserSource<Item>;
}) => {
  const browser = useFolderBrowser({ mode, source });
  const [storage] = useState(createMemoryStorage);

  return (
    <FolderBrowser<Item>
      browser={browser}
      mode={mode}
      onPressItem={onPressItem && ((entry) => onPressItem(entry.id))}
      onReconnect={onReconnect}
      rootEyebrow="Library"
      searchEverywhereLabel="the whole library"
      searchHistoryStorage={storage}
      source={source}
    />
  );
};

describe('FolderBrowser', () => {
  beforeEach(() => setTestWindowSize(TEST_TALL_WINDOW));
  afterEach(cleanup);

  it('lists the root, opens a folder, and goes back', async () => {
    render(<Harness />);

    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    assert.equal(screen.queryByLabelText('Already at root') !== null, true);

    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() => screen.getByLabelText('Open folder Spring'));

    assert.ok(hasRenderedText('Ave verum'));
    fireEvent.press(screen.getByLabelText('Go to parent folder'));
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
  });

  it('passes an item press to the caller', async () => {
    const pressed: string[] = [];

    render(<Harness onPressItem={(id) => pressed.push(id)} />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() => screen.getByLabelText('Ave verum'));

    fireEvent.press(screen.getByLabelText('Ave verum'));
    assert.deepEqual(pressed, ['ave']);
  });

  it('hides items in a folder picker', async () => {
    render(<Harness mode={{ kind: 'pick-folder' }} />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() => screen.getByLabelText('Open folder Spring'));

    assert.equal(screen.queryByLabelText('Ave verum'), null);
  });

  it('searches by name and says where', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));

    fireEvent.changeText(
      screen.getByLabelText('Search the whole library'),
      'spr',
    );
    fireEvent(
      screen.getByLabelText('Search the whole library'),
      'submitEditing',
      { nativeEvent: { text: 'spr' } },
    );

    await waitFor(() => screen.getByLabelText('Open folder Spring'));
    assert.ok(hasRenderedText('Results for “spr” in the whole library'));
  });

  it('searches for the text in the field even before its draft has rendered', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));

    // Enter right after typing: the field holds the text, the draft not yet.
    fireEvent(
      screen.getByLabelText('Search the whole library'),
      'submitEditing',
      { nativeEvent: { text: 'spr' } },
    );

    await waitFor(() => screen.getByLabelText('Open folder Spring'));
    assert.ok(hasRenderedText('Results for “spr” in the whole library'));
  });

  it('shows the root switcher only for a source with several roots, and offers Reconnect Drive', async () => {
    const reconnects: number[] = [];
    const drive: FolderBrowserSource<Item> = {
      classifyFailure: () => 'needs-drive-access',
      list: async () => {
        throw new Error('401');
      },
      pathTo: async () => [],
      roots: [
        { id: 'root', name: 'My Drive', rootId: 'root' },
        {
          id: 'shared-with-me',
          name: 'Shared with you',
          rootId: 'shared-with-me',
        },
      ],
    };

    render(<Harness onReconnect={() => reconnects.push(1)} source={drive} />);
    await waitFor(() => screen.getByLabelText('Reconnect Drive'));

    assert.ok(hasRenderedText('Shared with you'));
    assert.equal(screen.queryByLabelText('Search the whole library'), null);
    fireEvent.press(screen.getByLabelText('Reconnect Drive'));
    assert.deepEqual(reconnects, [1]);
  });

  it('shows no root switcher for the library', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));

    assert.equal(hasRenderedText('Shared with you'), false);
  });

  it('folds search behind a Search button on a short window', async () => {
    setTestWindowSize({ height: 600, width: 390 });
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));

    assert.equal(screen.queryByLabelText('Search the whole library'), null);
    fireEvent.press(screen.getByLabelText('Search'));
    assert.ok(screen.getByLabelText('Search the whole library'));
  });
});
