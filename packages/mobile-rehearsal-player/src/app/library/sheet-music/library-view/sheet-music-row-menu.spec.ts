import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SheetMusicSource } from '@org/audio-library-models';

import {
  subscribeToSavedItemRequests,
  type SavedLibraryRequest,
} from '../../components/saved-item-menu/saved-item-requests';
import { openSheetMusicCopy, openSheetMusicRow } from './open-sheet-music-row';
import type {
  SheetMusicLibraryRow,
  SheetMusicOwner,
} from './sheet-music-library-model';
import { resolveSheetMusicRowMenu } from './sheet-music-row-menu';

const source: SheetMusicSource = {
  id: 'sm-1',
  label: 'Kyrie',
  location: { kind: 'drive', fileId: 'f-1', name: 'Kyrie.pdf' },
  format: 'pdf',
  addedAt: '2027-01-01T10:00:00.000Z',
};
const track: SheetMusicOwner = {
  kind: 'track',
  id: 't-1',
  name: 'Alto',
  source,
};
const composite: SheetMusicOwner = {
  kind: 'composite',
  id: 'c-1',
  name: 'Kyrie mix',
  source,
};
const row = (change: Partial<SheetMusicLibraryRow>): SheetMusicLibraryRow => ({
  key: 'drive:f-1',
  name: 'Kyrie',
  meta: 'PDF',
  isExternal: false,
  owners: [],
  source,
  ...change,
});
const savedRow = row({
  saved: { id: 'sm-1', source, createdAt: source.addedAt },
});
const menuFor = (target: SheetMusicLibraryRow, canMutateLibrary = true) => {
  const calls: string[] = [];
  const actions = resolveSheetMusicRowMenu(target, {
    canMutateLibrary,
    getOfflineActions: ({ id }) => [
      {
        id: 'keep',
        label: 'Keep offline',
        onPress: () => calls.push(`keep ${id}`),
      },
    ],
    onAddToTracks: ({ key }) => calls.push(`attach ${key}`),
    onCopyToLibrary: ({ key }) => calls.push(`copy ${key}`),
    onMove: ({ id }) => calls.push(`move ${id}`),
    onRemove: ({ id }) => calls.push(`remove ${id}`),
    onRename: ({ id }) => calls.push(`rename ${id}`),
  });

  return { actions, calls };
};
const collectRequests = (run: () => void) => {
  const requests: SavedLibraryRequest[] = [];
  const stop = subscribeToSavedItemRequests((request) =>
    requests.push(request),
  );

  run();
  stop();

  return requests;
};

describe('resolveSheetMusicRowMenu', () => {
  it('offers a saved score the actions of a library file', () => {
    const { actions, calls } = menuFor(savedRow);

    assert.deepEqual(
      actions.map(({ label }) => label),
      [
        'Rename',
        'Move to folder',
        'Add to tracks',
        'Keep offline',
        'Remove from library',
      ],
    );
    actions.forEach(({ onPress }) => onPress());
    assert.deepEqual(calls, [
      'rename sm-1',
      'move sm-1',
      'attach drive:f-1',
      'keep sm-1',
      'remove sm-1',
    ]);
  });

  it('offers a copy with marks where one can be made, not for a link', () => {
    const saved: string[] = [];
    const labelsOf = (target: SheetMusicLibraryRow) =>
      resolveSheetMusicRowMenu(target, {
        canMutateLibrary: false,
        getOfflineActions: () => [],
        onAddToTracks: () => undefined,
        onCopyToLibrary: () => undefined,
        onMove: () => undefined,
        onRemove: () => undefined,
        onRename: () => undefined,
        onSaveCopy: ({ id }) => saved.push(id),
      });
    const action = labelsOf(savedRow).find(({ id }) => id === 'save-copy');

    assert.equal(action?.label, 'Save a copy with marks');
    // Saving a copy changes nothing in the library.
    assert.ok(!action.disabled);
    action.onPress();
    assert.deepEqual(saved, ['sm-1']);
    assert.ok(
      labelsOf({ ...savedRow, isExternal: true }).every(
        ({ id }) => id !== 'save-copy',
      ),
    );
  });

  it('asks for the viewer with the copy open', () => {
    assert.deepEqual(
      collectRequests(() => openSheetMusicCopy({ id: 'sm-1' })),
      [
        {
          action: 'library-sheet-music-view',
          id: 'sm-1',
          kind: 'track',
          savesCopy: true,
        },
      ],
    );
  });

  it('offers a score only on a track the copy, and its track', () => {
    const { actions } = menuFor(row({ owners: [track] }));

    assert.deepEqual(
      actions.map(({ label }) => label),
      ['Copy to library', 'Add to other tracks', 'Manage on its track'],
    );
    assert.deepEqual(
      collectRequests(() => actions[2]?.onPress()),
      [{ action: 'sheet-music', id: 't-1', kind: 'track' }],
    );
  });

  it('names each owner when there are several', () => {
    const { actions } = menuFor(row({ owners: [track, composite] }));

    assert.deepEqual(
      actions.slice(2).map(({ label }) => label),
      ['Manage on Alto', 'Manage on Kyrie mix'],
    );
    assert.deepEqual(
      collectRequests(() => actions[3]?.onPress()),
      [{ action: 'composite-sheet-music', id: 'c-1', kind: 'track' }],
    );
  });

  it('keeps writes off while the library cannot be changed', () => {
    assert.deepEqual(
      menuFor(savedRow, false).actions.map(({ disabled }) => disabled),
      [true, true, true, undefined, true],
    );
  });
});

describe('openSheetMusicRow', () => {
  it('opens a saved score as itself, also when a track has it', () => {
    assert.deepEqual(
      collectRequests(() =>
        openSheetMusicRow({ ...savedRow, owners: [track] }),
      ),
      [{ action: 'library-sheet-music-view', id: 'sm-1', kind: 'track' }],
    );
  });

  it('opens the rest on the first track or composite that has it', () => {
    assert.deepEqual(
      collectRequests(() =>
        openSheetMusicRow(row({ owners: [track, composite] })),
      ),
      [
        {
          action: 'sheet-music-view',
          id: 't-1',
          kind: 'track',
          sheetMusicId: 'sm-1',
        },
      ],
    );
    assert.deepEqual(
      collectRequests(() => openSheetMusicRow(row({ owners: [composite] }))),
      [
        {
          action: 'composite-sheet-music',
          id: 'c-1',
          kind: 'track',
          sheetMusicId: 'sm-1',
        },
      ],
    );
  });
});
