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
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { hasRenderedText } from '../../../../../test-support/rendered-text';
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
  isCovered = false,
  onNewFolder,
  onSelectionChange = () => undefined,
}: {
  isCovered?: boolean;
  onNewFolder?: () => void;
  onSelectionChange?: (selection: EmbeddedFolderPickerSelection) => void;
}) => {
  const [storage] = useState(createMemoryStorage);
  const [tree, setTree] = useState(TREE);
  const source = useMemo(
    () =>
      createLibraryFolderSource({
        createFolder: async (parentFolderId, name) => {
          if (name === 'Taken') {
            return {
              didComplete: false,
              issue: {
                message: 'An item named "Taken" already exists here.',
                title: 'Name in use',
              },
            };
          }

          setTree((current) => ({
            ...current,
            folders: [...current.folders, folder('new', name, parentFolderId)],
          }));

          return { createdFolderId: 'new', didComplete: true, issue: null };
        },
        tree,
      }),
    [tree],
  );

  return (
    <EmbeddedFolderPicker
      accessory={<Text>Summary</Text>}
      cover={isCovered ? <Text>Details</Text> : undefined}
      onNewFolder={onNewFolder}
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
      source={source}
      verb="Import"
    />
  );
};

const describeSelection = ({
  isBusy,
  path,
  refusal,
}: EmbeddedFolderPickerSelection) =>
  [formatFolderBrowserPath(path), refusal, isBusy ? 'busy' : null]
    .filter(Boolean)
    .join(' — ');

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

  it('makes a new folder in the one shown, opens it and reports the wait', async () => {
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

    fireEvent.press(screen.getByLabelText('New folder'));
    assert.equal(screen.queryByLabelText('New folder'), null);
    fireEvent.changeText(screen.getByLabelText('Folder name'), 'Spring');
    fireEvent.press(screen.getByLabelText('Create'));

    await waitFor(() =>
      assert.equal(reported.at(-1), 'Library / Choir / Spring'),
    );
    assert.ok(reported.includes('Library / Choir — busy'));
    assert.ok(
      hasRenderedText('No folders here. Import here, or make a new folder.'),
    );
    assert.ok(screen.getByLabelText('New folder'));
  });

  it('keeps the typed name and says why when a folder cannot be made', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('New folder'));
    fireEvent.press(screen.getByLabelText('New folder'));
    fireEvent.changeText(screen.getByLabelText('Folder name'), 'Taken');
    fireEvent.press(screen.getByLabelText('Create'));

    await waitFor(() => assert.ok(hasRenderedText('Name in use')));
    assert.equal(screen.getByLabelText('Folder name').props.value, 'Taken');
  });

  it('keeps the folder shown while something covers it, with New folder in reach', async () => {
    const reported: string[] = [];
    let newFolderPresses = 0;
    const props = {
      onNewFolder: () => {
        newFolderPresses += 1;
      },
      onSelectionChange: (selection: EmbeddedFolderPickerSelection) =>
        reported.push(describeSelection(selection)),
    };
    const view = render(<Harness {...props} />);

    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() => assert.equal(reported.at(-1), 'Library / Choir'));

    view.rerender(<Harness {...props} isCovered />);
    assert.ok(hasRenderedText('Details'));
    assert.ok(hasRenderedText('Summary'));
    assert.equal(screen.queryByLabelText('Go to parent folder'), null);
    fireEvent.press(screen.getByLabelText('New folder'));
    assert.equal(newFolderPresses, 1);

    view.rerender(<Harness {...props} />);
    assert.ok(screen.getByLabelText('Go to parent folder'));
    assert.ok(hasRenderedText('Inside Choir.'));
    assert.equal(reported.at(-1), 'Library / Choir');
  });
});
