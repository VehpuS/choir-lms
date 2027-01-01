import type {
  LibrarySheetMusic,
  SheetMusicSource,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import {
  createSavedSheetMusicStore,
  type SavedSheetMusicStore,
} from './saved-sheet-music-store';

const AT = '2027-01-01T10:00:00.000Z';
const onTrack: SheetMusicSource = {
  id: 'sheet-music:track',
  label: 'Kyrie',
  location: { kind: 'drive', fileId: 'score-1', name: 'Kyrie.pdf' },
  format: 'pdf',
  pdfLayout: 'pages',
  addedAt: AT,
};
const link = {
  format: 'link' as const,
  label: 'Gloria',
  location: { kind: 'url' as const, url: 'https://host.example/gloria' },
};

/** A promise the test settles itself, to hold one step open. */
const createGate = () => {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { open: () => open(), opened };
};

describe('saved sheet music store', () => {
  let stored: LibrarySheetMusic[];
  let placed: [string, string | undefined][];
  let store: SavedSheetMusicStore;

  beforeEach(() => {
    stored = [];
    placed = [];
    store = createSavedSheetMusicStore({
      storage: {
        list: async () => stored,
        update: async (change) => (stored = change(stored)),
        remove: async (id) =>
          (stored = stored.filter((saved) => saved.id !== id)),
      },
      place: async ({ source }, folderId) => {
        placed.push([source.label, folderId]);
      },
    });
  });

  it('copies a track source into a folder before it is published', async () => {
    const publishedAfter: number[] = [];

    store.subscribe(() => publishedAfter.push(placed.length));
    const result = await store.copy(onTrack, 'folder:concert');

    assert.equal(result.status, 'saved');
    assert.deepEqual(placed, [['Kyrie', 'folder:concert']]);
    assert.deepEqual(publishedAfter, [1]);
    assert.equal(store.getSnapshot()[0]?.source.pdfLayout, 'pages');
    assert.notEqual(store.getSnapshot()[0]?.id, onTrack.id);
  });

  it('keeps one record per file and names the one it has', async () => {
    const [first, second] = await Promise.all([
      store.copy(onTrack),
      store.copy({ ...onTrack, label: 'Another name' }),
    ]);

    assert.equal(first.status, 'saved');
    assert.equal(second.status, 'exists');
    assert.equal(
      second.status === 'exists' && second.saved.source.label,
      'Kyrie',
    );
    assert.equal(stored.length, 1);
    assert.equal(placed.length, 1);
  });

  it('refuses a link that cannot be used', async () => {
    const result = await store.add({
      ...link,
      location: { kind: 'url', url: 'nope' },
    });

    assert.deepEqual(result, { status: 'failed' });
    assert.deepEqual(stored, []);
  });

  it('keeps a score whose folder could not take it', async () => {
    const failing = createSavedSheetMusicStore({
      storage: {
        list: async () => stored,
        update: async (change) => (stored = change(stored)),
        remove: async () => [],
      },
      place: () => Promise.reject(new Error('gone')),
    });

    const result = await failing.add(link, 'folder:gone');

    assert.equal(result.status === 'saved' && result.isInFolder, false);
    assert.equal(result.status, 'saved');
    assert.equal(failing.getSnapshot().length, 1);
  });

  it('shows every save when a slow folder lets a later one finish first', async () => {
    const slow = createGate();
    const overlapping = createSavedSheetMusicStore({
      storage: {
        list: async () => stored,
        update: async (change) => (stored = change(stored)),
        remove: async () => undefined,
      },
      place: async (_saved, folderId) =>
        folderId === 'folder:slow' ? slow.opened : undefined,
    });
    const first = overlapping.copy(onTrack, 'folder:slow');

    await overlapping.add(link);
    slow.open();
    await first;

    assert.deepEqual(
      overlapping.getSnapshot().map(({ source }) => source.label),
      ['Kyrie', 'Gloria'],
    );
  });

  it('keeps a save that finishes while another score is removed', async () => {
    const tidied = createGate();
    const overlapping = createSavedSheetMusicStore({
      storage: {
        list: async () => stored,
        update: async (change) => (stored = change(stored)),
        remove: async (id) => {
          stored = stored.filter((saved) => saved.id !== id);
          await tidied.opened;
        },
      },
      place: async () => undefined,
    });
    const copied = await overlapping.copy(onTrack);
    const removal = overlapping.remove(
      copied.status === 'failed' ? '' : copied.saved.id,
    );

    await overlapping.add(link);
    tidied.open();
    await removal;

    assert.deepEqual(
      overlapping.getSnapshot().map(({ source }) => source.label),
      ['Gloria'],
    );
  });

  it('changes a copy and says whether it is still there', async () => {
    const result = await store.copy(onTrack);
    const id = result.status === 'failed' ? '' : result.saved.id;

    assert.equal(await store.change(id, { label: 'Kyrie II' }), true);
    assert.equal(store.getSnapshot()[0]?.source.label, 'Kyrie II');
    assert.equal(onTrack.label, 'Kyrie');

    await store.remove(id);
    assert.deepEqual(store.getSnapshot(), []);
    assert.equal(await store.change(id, { label: 'Back' }), false);
  });

  it('points a link at its Drive copy', async () => {
    const result = await store.add(link);
    const id = result.status === 'failed' ? '' : result.saved.id;

    await store.replaceWithDrive(id, { fileId: 'd-9', name: 'Gloria.pdf' });

    assert.deepEqual(store.getSnapshot()[0]?.source.location, {
      kind: 'drive',
      fileId: 'd-9',
      name: 'Gloria.pdf',
    });
    assert.equal(store.getSnapshot()[0]?.source.format, 'pdf');
  });
});
