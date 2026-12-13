import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { RehearsalLibraryFileTree } from '@org/audio-library-models';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native/pure';
import { useState } from 'react';

import {
  setTestWindowSize,
  TEST_TALL_WINDOW,
} from '../../../../../test-support/window-size';
import { formatFolderBrowserPath } from '../model/navigation';
import { createLibraryFolderSource } from '../sources/library-folder-source';
import {
  EmbeddedFolderPicker,
  type EmbeddedFolderPickerSelection,
} from './embedded-folder-picker';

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
    folder('locked', 'Locked', 'root'),
  ],
  rootFolderId: 'root',
  version: 1,
};
const SOURCE = createLibraryFolderSource({ tree: TREE });

// Search history and recents live in device storage, which needs a browser
// `window` under node; an in-memory store stands in.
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
  onSelectionChange,
}: {
  onSelectionChange: (selection: EmbeddedFolderPickerSelection) => void;
}) => {
  const [storage] = useState(createMemoryStorage);

  return (
    <EmbeddedFolderPicker
      onSelectionChange={onSelectionChange}
      recentPurpose="library-import"
      recentStorage={storage}
      rootEyebrow="Library"
      rule={(location) =>
        location.id === 'locked'
          ? { includesContents: false, reason: 'Not here.' }
          : true
      }
      searchEverywhereLabel="the whole library"
      searchHistoryStorage={storage}
      source={SOURCE}
    />
  );
};

const describeSelection = ({ path, refusal }: EmbeddedFolderPickerSelection) =>
  [formatFolderBrowserPath(path), refusal].filter(Boolean).join(' — ');

describe('EmbeddedFolderPicker', () => {
  beforeEach(() => setTestWindowSize(TEST_TALL_WINDOW));
  afterEach(cleanup);

  it('reports the folder shown on open and after every move, with any refusal', async () => {
    const reported: string[] = [];

    render(
      <Harness
        onSelectionChange={(selection) =>
          reported.push(describeSelection(selection))
        }
      />,
    );
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() => assert.equal(reported.at(-1), 'Library / Choir'));

    fireEvent.press(screen.getByLabelText('Go to parent folder'));
    await waitFor(() => screen.getByLabelText('Open folder Locked'));
    fireEvent.press(screen.getByLabelText('Open folder Locked'));

    await waitFor(() =>
      assert.deepEqual(reported, [
        'Library',
        'Library / Choir',
        'Library',
        'Library / Locked — Not here.',
      ]),
    );
  });
});
