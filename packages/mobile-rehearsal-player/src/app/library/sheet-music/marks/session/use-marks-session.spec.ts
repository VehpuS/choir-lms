import type { SheetMusicLocation } from '@org/audio-library-models';
import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from '@testing-library/react-native/pure';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  buildCommentMark,
  buildStrokeMark,
  buildTextMark,
} from '../mark-test-fixtures.js';
import { createMarksStore, type MarksStore } from '../store/marks-store.js';
import { createMemoryMarksBackend } from '../store/memory-marks-backend.js';
import { useMarksSession } from './use-marks-session.js';

const SCORE: SheetMusicLocation = {
  fileId: 'score-1',
  kind: 'drive',
  name: 'Score',
};
const LINE = buildStrokeMark({ id: 'line' });
const PLACE = { anchor: { kind: 'page', page: 0 }, at: [0.2, 0.3] } as const;

const open = async (
  marks: Parameters<MarksStore['save']>[1] = [],
  store = createMarksStore(createMemoryMarksBackend()),
) => {
  await store.save(SCORE, marks);

  const { result } = await renderHook(() => useMarksSession(SCORE, store));

  await waitFor(() => assert.ok(result.current.isReady));

  return {
    result,
    run: (change: (session: typeof result.current) => void) =>
      act(async () => change(result.current)),
    stored: async () => (await store.list())[0]?.marks ?? [],
  };
};

const surfaceOf = (result: { current: ReturnType<typeof useMarksSession> }) => {
  const { surface } = result.current;

  assert.ok(surface);

  return surface;
};

describe('useMarksSession', () => {
  afterEach(cleanup);

  it('stores each stroke and takes it back with undo', async () => {
    const { result, run, stored } = await open();

    await run((session) => session.start());
    await run(() => surfaceOf(result).events.onAdd(LINE));
    assert.deepEqual(await stored(), [LINE]);

    await run((session) => session.undo());
    assert.deepEqual(await stored(), []);

    await run((session) => session.redo());
    assert.deepEqual(surfaceOf(result).state.marks, [LINE]);
    assert.equal(result.current.canRedo, false);
  });

  it('adds a text where the finger tapped, and selects it', async () => {
    const { result, run, stored } = await open();

    await run((session) => session.start());
    await run((session) => session.chooseTool('text'));
    await run(() => surfaceOf(result).events.onPlace('text', PLACE));
    assert.equal(surfaceOf(result).state.isBusy, true);
    await run((session) => session.saveText('  breathe '));

    const [mark] = await stored();

    assert.ok(mark?.kind === 'text');
    assert.deepEqual([mark.text, mark.at], ['breathe', [0.2, 0.3]]);
    assert.equal(result.current.tool, 'select');
    assert.equal(result.current.selected?.id, mark.id);
    assert.equal(result.current.sheet, undefined);
  });

  it('opens a comment from its pin and changes its words', async () => {
    const comment = buildCommentMark({ id: 'pin' });
    const { result, run, stored } = await open([comment]);

    await run(() => surfaceOf(result).events.onOpenComment('pin'));
    assert.equal(result.current.sheet?.kind, 'read');
    await run((session) => session.edit());
    await run((session) => session.saveText('Watch the conductor'));

    assert.deepEqual(await stored(), [
      { ...comment, text: 'Watch the conductor' },
    ]);
  });

  it('gives color and size to the selected mark, a slider drag as one step', async () => {
    const { result, run, stored } = await open([LINE]);

    await run((session) => session.start());
    await run((session) => session.chooseTool('select'));
    await run(() => surfaceOf(result).events.onSelect(['line']));
    await run((session) => session.changeStyle({ color: '#1e8e3e' }));
    await run((session) => session.changeStyle({ size: 5 }, 'drag'));
    await run((session) => session.changeStyle({ size: 8 }, 'drag'));
    await run((session) => session.endStyleDrag());

    assert.deepEqual(await stored(), [{ ...LINE, color: '#1e8e3e', width: 8 }]);

    await run((session) => session.undo());
    assert.deepEqual(await stored(), [{ ...LINE, color: '#1e8e3e' }]);
    await run((session) => session.undo());
    assert.deepEqual(await stored(), [LINE]);
  });

  it('remembers color and size for the tool, not for the others', async () => {
    const { result, run } = await open();

    await run((session) => session.start());
    await run((session) => session.chooseTool('highlight'));
    await run((session) =>
      session.changeStyle({ color: '#aabbcc', size: 30 }, 'drag'),
    );

    assert.deepEqual(
      [surfaceOf(result).state.color, surfaceOf(result).state.size],
      ['#aabbcc', 30],
    );
    assert.equal(result.current.pickedColor, '#aabbcc');

    await run((session) => session.chooseTool('pen'));
    assert.notEqual(surfaceOf(result).state.color, '#aabbcc');
    await run((session) => session.chooseTool('highlight'));
    assert.equal(surfaceOf(result).state.color, '#aabbcc');
  });

  it('remembers the chosen shape, each with a size of its own', async () => {
    const { result, run } = await open();

    await run((session) => session.start());
    await run((session) => session.chooseTool('shape'));
    await run((session) => session.chooseShape('crescendo'));
    await run((session) => session.changeStyle({ size: 30 }));
    assert.deepEqual(
      [surfaceOf(result).state.shape, surfaceOf(result).state.size],
      ['crescendo', 30],
    );

    await run((session) => session.chooseShape('accent'));
    assert.equal(surfaceOf(result).state.size, 18);
    await run((session) => session.chooseShape('diminuendo'));
    assert.equal(surfaceOf(result).state.size, 30);
  });

  it('duplicates and deletes the selected mark', async () => {
    const text = buildTextMark({ id: 'text' });
    const { result, run, stored } = await open([text]);

    await run((session) => session.start());
    await run((session) => session.chooseTool('select'));
    await run(() => surfaceOf(result).events.onSelect(['text']));
    await run((session) => session.duplicateSelected());
    assert.equal((await stored()).length, 2);
    assert.notEqual(result.current.selected?.id, 'text');

    await run((session) => session.deleteSelected());
    assert.deepEqual(await stored(), [text]);
    assert.equal(result.current.selected, undefined);
  });

  it('changes several marks in one step, each keeping its own size', async () => {
    const highlight = buildStrokeMark({
      id: 'highlight',
      kind: 'highlight',
      width: 20,
    });
    const text = buildTextMark({ id: 'text' });
    const marks = [LINE, highlight, text];
    const { result, run, stored } = await open(marks);

    await run((session) => session.start());
    await run((session) => session.chooseTool('select'));
    await run(() => surfaceOf(result).events.onSelect(['line', 'highlight']));
    assert.equal(result.current.isSelectingSeveral, true);
    assert.equal(result.current.selected, undefined);

    await run((session) => session.changeStyle({ color: '#1e8e3e' }));
    assert.deepEqual(await stored(), [
      { ...LINE, color: '#1e8e3e' },
      { ...highlight, color: '#1e8e3e' },
      text,
    ]);
    await run((session) => session.undo());
    assert.deepEqual(await stored(), marks);

    await run((session) => session.duplicateSelected());
    assert.equal((await stored()).length, 5);
    assert.equal(result.current.selection.length, 2);
    await run((session) => session.deleteSelected());
    assert.deepEqual(await stored(), marks);

    await run((session) => session.toggleSeveral());
    assert.equal(result.current.isSelectingSeveral, false);
  });

  it('hides marks only while reading, and removes them all in one step', async () => {
    const { result, run, stored } = await open([LINE]);

    await run((session) => session.setHidden(true));
    assert.deepEqual(surfaceOf(result).state.marks, []);

    await run((session) => session.start());
    assert.deepEqual(surfaceOf(result).state.marks, [LINE]);
    await run((session) => session.setHidden(false));

    await run((session) => session.removeAll());
    assert.deepEqual(await stored(), []);
    await run((session) => session.undo());
    assert.deepEqual(await stored(), [LINE]);
  });

  it('points a comment out, and shows hidden marks for it', async () => {
    const comment = buildCommentMark({ id: 'pin' });
    const { result, run } = await open([LINE, comment]);

    assert.deepEqual(result.current.comments, [comment]);
    await run((session) => session.setHidden(true));
    await run((session) => session.pointOut('pin'));
    assert.equal(result.current.isHidden, false);
    assert.deepEqual(surfaceOf(result).state.pointedOut, {
      id: 'pin',
      token: 1,
    });
    await run((session) => session.pointOut('pin'));
    assert.equal(surfaceOf(result).state.pointedOut?.token, 2);
  });

  it('says when a mark was not stored, and stores it on another try', async () => {
    const backend = createMemoryMarksBackend();
    const device = { isFull: false };
    const { result, run, stored } = await open(
      [],
      createMarksStore({
        ...backend,
        write: (...args) =>
          device.isFull
            ? Promise.reject(new Error('full'))
            : backend.write(...args),
      }),
    );

    device.isFull = true;
    await run((session) => session.start());
    await run(() => surfaceOf(result).events.onAdd(LINE));
    assert.equal(result.current.hasUnsaved, true);
    assert.deepEqual(surfaceOf(result).state.marks, [LINE]);

    device.isFull = false;
    await run((session) => session.retrySave());
    assert.equal(result.current.hasUnsaved, false);
    assert.deepEqual(await stored(), [LINE]);
  });
});
