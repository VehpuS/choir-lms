import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileTree,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native/pure';
import { useMemo, useState } from 'react';

import { hasRenderedText } from '../../../../../test-support/rendered-text';
import {
  setTestWindowSize,
  TEST_TALL_WINDOW,
} from '../../../../../test-support/window-size';
import {
  blockMoveIntoSelection,
  blockMoveToOrigin,
  combineDestinationRules,
} from '../model/destination-rules';
import type { FolderPickerChooseResult } from '../model/folder-picker-flow';
import type { FolderBrowserLocation } from '../model/navigation';
import { getRecentDestinationsKey } from '../model/recent-destinations-store';
import { createLibraryFolderSource } from '../sources/library-folder-source';
import { FolderPickerPanel } from './folder-picker-panel';

const folder = (
  id: string,
  name: string,
  parentFolderId: string | null,
): RehearsalLibraryFolderNode => ({
  createdAt: '2026-12-08T00:00:00.000Z',
  id,
  name,
  parentFolderId,
});

const FOLDERS = [
  folder('root', 'Library', null),
  folder('choir', 'Choir', 'root'),
  folder('spring', 'Spring', 'choir'),
  folder('basses', 'Basses', 'root'),
];
const at = (id: string, name: string) => ({ id, name, rootId: 'root' });

// Recent destinations live in device storage, which needs a browser `window`
// under node; an in-memory store stands in.
const createMemoryStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));

  return {
    getItem: async (key: string) => values.get(key) ?? null,
    removeItem: async (key: string) => {
      values.delete(key);
    },
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    values,
  };
};

type HarnessProps = {
  footerNote?: string | ((folder: FolderBrowserLocation) => string);
  onChoose?: (
    folder: FolderBrowserLocation,
  ) => Promise<FolderPickerChooseResult> | FolderPickerChooseResult;
  onChosen?: (path: readonly FolderBrowserLocation[]) => void;
  selectedFolderIds?: ReadonlySet<string>;
  storage?: ReturnType<typeof createMemoryStorage>;
};

/** The library tree in state, so a created folder rebuilds the source as Files does. */
const Harness = ({
  footerNote,
  onChoose = () => ({ status: 'done' }),
  onChosen,
  selectedFolderIds = new Set(),
  storage: givenStorage,
}: HarnessProps) => {
  const [storage] = useState(() => givenStorage ?? createMemoryStorage());
  const [folders, setFolders] = useState(FOLDERS);
  const source = useMemo(() => {
    const tree: RehearsalLibraryFileTree = {
      fileLinks: [],
      folders,
      rootFolderId: 'root',
      version: 1,
    };

    return createLibraryFolderSource({
      createFolder: async (parentFolderId, name) => {
        setFolders((current) => [
          ...current,
          folder('new', name.trim(), parentFolderId),
        ]);

        return { createdFolderId: 'new', didComplete: true, issue: null };
      },
      tree,
    });
  }, [folders]);
  const foldersById = indexRehearsalLibraryFolders(folders);

  return (
    <FolderPickerPanel
      folderExists={(id) => foldersById.has(id)}
      footerNote={footerNote}
      onCancel={() => undefined}
      onChoose={onChoose}
      onChosen={onChosen}
      originFolderId="choir"
      recentPurpose="library-move"
      recentStorage={storage}
      rootEyebrow="Library"
      rule={combineDestinationRules(
        blockMoveIntoSelection(selectedFolderIds, foldersById),
        blockMoveToOrigin('choir'),
      )}
      searchEverywhereLabel="the whole library"
      searchHistoryStorage={storage}
      source={source}
      verb="Move"
    />
  );
};

describe('FolderPickerPanel', () => {
  beforeEach(() => setTestWindowSize(TEST_TALL_WINDOW));
  afterEach(cleanup);

  it('moves into the folder shown and remembers it', async () => {
    const chosen: string[] = [];
    const storage = createMemoryStorage();

    render(
      <Harness
        onChoose={(target) => {
          chosen.push(target.id);
          return { status: 'done' };
        }}
        storage={storage}
      />,
    );
    await waitFor(() => screen.getByLabelText('Open folder Basses'));
    fireEvent.press(screen.getByLabelText('Open folder Basses'));
    await waitFor(() => screen.getByLabelText('Move here, Basses'));

    fireEvent.press(screen.getByLabelText('Move here, Basses'));
    await waitFor(() => assert.deepEqual(chosen, ['basses']));
    await waitFor(() =>
      assert.ok(
        storage.values
          .get(getRecentDestinationsKey('library-move'))
          ?.includes('basses'),
      ),
    );
  });

  it('opens at the last destination and offers recent chips that navigate', async () => {
    const storage = createMemoryStorage({
      [getRecentDestinationsKey('library-move')]: JSON.stringify([
        { path: [at('root', 'Library'), at('basses', 'Basses')] },
        {
          path: [
            at('root', 'Library'),
            at('choir', 'Choir'),
            at('spring', 'Spring'),
          ],
        },
        { path: [at('root', 'Library'), at('gone', 'Gone')] },
      ]),
    });

    render(<Harness storage={storage} />);
    await waitFor(() => screen.getByLabelText('Move here, Basses'));

    assert.equal(screen.queryByLabelText('Go to Gone'), null);
    fireEvent.press(screen.getByLabelText('Go to Spring'));
    await waitFor(() => screen.getByLabelText('Move here, Spring'));
  });

  it('labels the origin and refuses it with its reason', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    fireEvent.press(screen.getByLabelText('Open folder Choir'));

    const commit = await waitFor(() =>
      screen.getByLabelText('Move here, Choir (current folder)'),
    );

    assert.equal(
      commit.props['aria-disabled'] ??
        commit.props.accessibilityState?.disabled,
      true,
    );
    assert.ok(hasRenderedText('The selection is already here.'));
  });

  it('dims a selected folder with why, and still opens nothing into itself', async () => {
    render(<Harness selectedFolderIds={new Set(['basses'])} />);
    await waitFor(() => screen.getByLabelText('Open folder Basses'));

    assert.ok(hasRenderedText("A folder can't move into itself."));
  });

  it('shows a conflict and recovers with one tap', async () => {
    const chosen: string[] = [];

    render(
      <Harness
        onChoose={() => ({
          issue: {
            message:
              'An item named "Altos" already exists in the target folder.',
            title: 'Could not move',
          },
          recovery: {
            label: 'Use "Altos (2)"',
            run: async () => {
              chosen.push('recovered');
              return { status: 'done' };
            },
          },
          status: 'issue',
        })}
        onChosen={() => chosen.push('chosen')}
      />,
    );
    await waitFor(() => screen.getByLabelText('Move here, Library'));
    fireEvent.press(screen.getByLabelText('Move here, Library'));
    await waitFor(() => screen.getByLabelText('Use "Altos (2)"'));

    assert.ok(hasRenderedText('Could not move'));
    fireEvent.press(screen.getByLabelText('Use "Altos (2)"'));
    await waitFor(() => assert.deepEqual(chosen, ['recovered', 'chosen']));
  });

  it('shows what choosing does, and why not where the folder is refused', async () => {
    const NOTE = 'The import goes in its own folder in';

    render(<Harness footerNote={(folder) => `${NOTE} ${folder.name}`} />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    assert.ok(hasRenderedText(`${NOTE} Library`));

    fireEvent.press(screen.getByLabelText('Open folder Choir'));
    await waitFor(() =>
      assert.ok(hasRenderedText('The selection is already here.')),
    );
    assert.equal(hasRenderedText(`${NOTE} Choir`), false);
  });

  it('makes a new folder in the one shown and opens it', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('New folder'));

    fireEvent.press(screen.getByLabelText('New folder'));
    fireEvent.changeText(screen.getByLabelText('Folder name'), 'Concert');
    fireEvent.press(screen.getByLabelText('Create'));

    const commit = await waitFor(() =>
      screen.getByLabelText('Move here, Concert'),
    );

    // Making the folder is done: the picker is not left busy.
    await waitFor(() => assert.notEqual(commit.props['aria-busy'], true));
    assert.notEqual(commit.props['aria-disabled'], true);
  });
});
