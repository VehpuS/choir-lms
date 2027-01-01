import {
  MAX_MARKS_PER_FILE,
  sheetMusicLocationKey,
  type SheetMusicLocation,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildStrokeMark, buildTextMark } from '../mark-test-fixtures.js';
import type { MarksBackend } from './marks-backend-types.js';
import { createMarksStore } from './marks-store.js';
import { createMemoryMarksBackend } from './memory-marks-backend.js';

const SCORE: SheetMusicLocation = {
  fileId: 'score-1',
  kind: 'drive',
  name: 'Score',
};
const OTHER: SheetMusicLocation = {
  fileId: 'score-2',
  kind: 'drive',
  name: 'Other',
};
const LINE = buildStrokeMark({ id: 'line' });
const TEXT = buildTextMark({ id: 'text' });

const failingBackend = (): MarksBackend => {
  const fail = () => Promise.reject(new Error('no store'));

  return { get: fail, list: fail, remove: fail, write: fail };
};

describe('createMarksStore', () => {
  it('reads back what was saved, in a new session', async () => {
    const backend = createMemoryMarksBackend();

    assert.equal(await createMarksStore(backend).save(SCORE, [LINE]), true);

    const store = createMarksStore(backend);

    assert.equal(store.getSnapshot(SCORE), undefined);
    assert.equal(await store.load(SCORE), true);
    assert.deepEqual(store.getSnapshot(SCORE), [LINE]);
  });

  it('shows marks at once and tells who listens', () => {
    const store = createMarksStore(createMemoryMarksBackend());
    let calls = 0;

    store.subscribe(() => {
      calls += 1;
    });
    void store.save(SCORE, [LINE]);

    assert.equal(calls, 1);
    assert.deepEqual(store.getSnapshot(SCORE), [LINE]);
  });

  it('keeps the marks on screen and says so when they were not stored', async () => {
    const store = createMarksStore(failingBackend());

    assert.equal(await store.save(SCORE, [LINE]), false);
    assert.deepEqual(store.getSnapshot(SCORE), [LINE]);
    assert.equal(store.hasUnsaved(SCORE), true);
    assert.equal(await store.load(OTHER), false);
  });

  it('writes only the last of many quick saves', async () => {
    const memory = createMemoryMarksBackend();
    let writes = 0;
    const store = createMarksStore({
      ...memory,
      write: (...args) => {
        writes += 1;

        return memory.write(...args);
      },
    });

    await Promise.all(
      [2, 3, 4].map((width) => store.save(SCORE, [{ ...LINE, width }])),
    );

    assert.equal(writes, 1);
    assert.deepEqual(await store.list(), [
      { location: SCORE, marks: [{ ...LINE, width: 4 }] },
    ]);
  });

  it('keeps no record of a file without marks', async () => {
    const store = createMarksStore(createMemoryMarksBackend());

    await store.save(SCORE, [LINE]);
    await store.save(SCORE, []);

    assert.deepEqual(await store.list(), []);
  });

  it('adds imported marks once and keeps the ones here', async () => {
    const store = createMarksStore(createMemoryMarksBackend());
    const changed = { ...LINE, width: 9 };

    await store.save(SCORE, [LINE]);
    await store.merge([{ location: SCORE, marks: [changed, TEXT] }]);
    await store.merge([{ location: SCORE, marks: [changed, TEXT] }]);

    assert.deepEqual(store.getSnapshot(SCORE), [LINE, TEXT]);
  });

  it('replaces the marks of every file', async () => {
    const store = createMarksStore(createMemoryMarksBackend());

    await store.save(SCORE, [LINE]);
    await store.replaceAll([{ location: OTHER, marks: [TEXT] }]);

    assert.deepEqual(store.getSnapshot(SCORE), []);
    assert.deepEqual(await store.list(), [{ location: OTHER, marks: [TEXT] }]);
  });

  it('copies marks to the file that stands in for a link', async () => {
    const store = createMarksStore(createMemoryMarksBackend());

    await store.save(SCORE, [LINE]);
    await store.copy(SCORE, OTHER);
    await store.load(OTHER);

    assert.deepEqual(store.getSnapshot(OTHER), [LINE]);
    assert.deepEqual(store.getSnapshot(SCORE), [LINE]);
  });

  describe('when the device is full', () => {
    const openFull = async () => {
      const memory = createMemoryMarksBackend();
      const device = { isFull: false };
      const store = createMarksStore({
        ...memory,
        write: (...args) =>
          device.isFull
            ? Promise.reject(new Error('full'))
            : memory.write(...args),
      });

      await store.save(SCORE, [LINE]);
      device.isFull = true;
      await store.save(SCORE, [LINE, TEXT]);

      return { device, store };
    };

    it('keeps the unsaved marks when the score is opened again', async () => {
      const { device, store } = await openFull();

      assert.equal(await store.load(SCORE), true);
      assert.deepEqual(store.getSnapshot(SCORE), [LINE, TEXT]);
      assert.equal(store.hasUnsaved(SCORE), true);

      device.isFull = false;
      await store.save(SCORE, [LINE, TEXT]);
      assert.equal(store.hasUnsaved(SCORE), false);
    });

    it('backs up what is on screen, not what was stored before', async () => {
      const { store } = await openFull();

      assert.deepEqual(await store.list(), [
        { location: SCORE, marks: [LINE, TEXT] },
      ]);
    });

    it('does not copy marks without saying so', async () => {
      const { store } = await openFull();

      await assert.rejects(store.copy(SCORE, OTHER));
    });
  });

  it('keeps a mark made while the file is read again', async () => {
    const store = createMarksStore(createMemoryMarksBackend());

    await store.save(SCORE, [LINE]);

    const reading = store.load(SCORE);
    const saving = store.save(SCORE, [LINE, TEXT]);

    await Promise.all([reading, saving]);
    assert.deepEqual(store.getSnapshot(SCORE), [LINE, TEXT]);
  });

  it('keeps a mark made while marks are being added', async () => {
    const memory = createMemoryMarksBackend();
    const added = { ...TEXT, id: 'added' };
    let draw: (() => void) | undefined;
    const store = createMarksStore({
      ...memory,
      write: async (...args) => {
        draw?.();
        await memory.write(...args);
      },
    });

    draw = () => {
      draw = undefined;
      void store.save(SCORE, [LINE]);
    };
    await store.merge([{ location: SCORE, marks: [added] }]);

    assert.deepEqual(store.getSnapshot(SCORE), [LINE, added]);
    assert.deepEqual(await store.list(), [
      { location: SCORE, marks: [LINE, added] },
    ]);
  });

  it('says how many added marks a full file left out', async () => {
    const store = createMarksStore(createMemoryMarksBackend());
    const many = Array.from({ length: MAX_MARKS_PER_FILE - 1 }, (_, index) => ({
      ...LINE,
      id: `line-${index}`,
    }));

    await store.save(SCORE, many);

    assert.deepEqual(
      await store.merge([{ location: SCORE, marks: [LINE, TEXT] }]),
      { leftOut: 1 },
    );
  });

  it('leaves out a stored record it cannot read', async () => {
    const key = sheetMusicLocationKey(SCORE);
    const store = createMarksStore({
      ...createMemoryMarksBackend(),
      get: async () => 'not marks',
      list: async () => [{ key, marks: 7 }, null],
    });

    await store.load(SCORE);

    assert.deepEqual(store.getSnapshot(SCORE), []);
    assert.deepEqual(await store.list(), []);
  });
});
