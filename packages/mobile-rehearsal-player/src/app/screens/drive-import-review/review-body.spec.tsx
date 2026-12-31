import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { DriveDiscoveryResult } from '@org/google-drive';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native/pure';
import { useState } from 'react';

import { hasRenderedText } from '../../../test-support/rendered-text';
import {
  setTestWindowSize,
  TEST_TALL_WINDOW,
} from '../../../test-support/window-size';
import { groupDriveBasket } from '../../library/drive/utils/drive-basket-model';
import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import { ReviewBody } from './review-body';

const AT = '2026-12-08T00:00:00.000Z';
const TREE = {
  fileLinks: [],
  folders: [
    { createdAt: AT, id: 'root', name: 'Library', parentFolderId: null },
    { createdAt: AT, id: 'choir', name: 'Choir', parentFolderId: 'root' },
  ],
  rootFolderId: 'root',
  version: 1 as const,
};
const FOLDER: DriveDiscoveryResult = {
  id: 'drive-folder',
  kind: 'folder',
  name: 'Sopranos',
  rootKind: 'my-drive',
  shared: false,
};
const REVIEW = {
  reviewSummary: {
    alreadyPresentTracks: 0,
    collapsedOverlaps: 0,
    foldersToCreate: 1,
    newTracks: 2,
    reusableTracks: 0,
    unsupportedFiles: 0,
  },
  status: 'review',
} as DriveImportControllerState;
const PREPARING: DriveImportControllerState = {
  progress: { completedItems: 0, phase: 'preparing', totalItems: 1 },
  status: 'preparing',
};
const BAR = 'Import summary: 2 new tracks, 1 new folder, 1 item selected';

// Recents and search history live in device storage, which needs a browser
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
  onRemove = () => undefined,
  state = REVIEW,
}: {
  onRemove?: (id: string) => void;
  state?: DriveImportControllerState;
}) => {
  const [storage] = useState(createMemoryStorage);

  return (
    <ReviewBody
      basketGroups={groupDriveBasket([FOLDER])}
      driveImportState={state}
      files={{
        clearIssue: () => undefined,
        createFolder: async () => ({ didComplete: false, issue: null }),
        tree: TREE,
      }}
      hasFolderSelection
      mode="preserve-structure"
      onRemove={onRemove}
      onSelectionChange={() => undefined}
      onSelectMode={() => undefined}
      recentStorage={storage}
      searchHistoryStorage={storage}
    />
  );
};

describe('ReviewBody', () => {
  beforeEach(() => setTestWindowSize(TEST_TALL_WINDOW));
  afterEach(cleanup);

  it('swaps the folders for the details and back from the summary bar', async () => {
    const removed: string[] = [];

    render(<Harness onRemove={(id) => removed.push(id)} />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));
    assert.equal(hasRenderedText('Folders to create'), false);

    fireEvent.press(screen.getByLabelText(BAR));
    assert.equal(screen.getByLabelText(BAR).props['aria-expanded'], true);
    assert.ok(hasRenderedText('Folders to create'));
    assert.ok(hasRenderedText('Preserve structure'));
    assert.equal(screen.queryByLabelText('Open folder Choir'), null);
    fireEvent.press(screen.getByLabelText('Remove Sopranos from selection'));
    assert.deepEqual(removed, [FOLDER.id]);

    fireEvent.press(screen.getByLabelText(BAR));
    assert.ok(screen.getByLabelText('Open folder Choir'));
    assert.equal(hasRenderedText('Folders to create'), false);
  });

  it('goes back to the folders to name a new one', async () => {
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('New folder'));
    fireEvent.press(screen.getByLabelText(BAR));
    fireEvent.press(screen.getByLabelText('New folder'));

    assert.ok(screen.getByLabelText('Folder name'));
    assert.ok(screen.getByLabelText('Open folder Choir'));
    assert.equal(screen.getByLabelText(BAR).props['aria-expanded'], false);
  });

  it('keeps the last counts in view while a change is planned', async () => {
    const view = render(<Harness />);

    await waitFor(() => screen.getByLabelText('New folder'));
    fireEvent.press(screen.getByLabelText(BAR));
    view.rerender(<Harness state={PREPARING} />);

    assert.ok(hasRenderedText('Calculating import summary'));
    assert.ok(hasRenderedText('Folders to create'));
  });

  it('shows the details beside the folders on a wide window, with no bar', async () => {
    setTestWindowSize({ height: 900, width: 1440 });
    render(<Harness />);
    await waitFor(() => screen.getByLabelText('Open folder Choir'));

    assert.ok(hasRenderedText('Folders to create'));
    assert.ok(screen.getByLabelText('New folder'));
    assert.equal(screen.queryByLabelText(BAR), null);
  });
});
