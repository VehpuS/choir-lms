import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  chooseTrackWithInput,
  type TrackFileInput,
} from './choose-device-track.web';

const createInput = () => {
  const listeners = new Map<string, () => void>();
  const input: TrackFileInput & { clicks: number } = {
    accept: '',
    addEventListener: (type, listener) => listeners.set(type, listener),
    click: () => {
      input.clicks += 1;
    },
    clicks: 0,
    files: null,
    type: '',
  };

  return { fire: (type: string) => listeners.get(type)?.(), input };
};

describe('chooseTrackWithInput', () => {
  it('opens an audio file chooser and reads the chosen file a window at a time', async () => {
    const { fire, input } = createInput();
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const choice = chooseTrackWithInput(input, '.mp3');

    assert.equal(input.type, 'file');
    assert.equal(input.accept, '.mp3');
    assert.equal(input.clicks, 1);

    input.files = [
      {
        name: 'Alto.mp3',
        size: bytes.length,
        slice: (start, end) => ({
          arrayBuffer: async () => bytes.slice(start, end).buffer,
        }),
        type: 'audio/mpeg',
      },
    ];
    fire('change');

    const result = await choice;

    assert.equal(result.status, 'chosen');

    if (result.status === 'chosen') {
      assert.equal(result.file.name, 'Alto.mp3');
      assert.equal(result.file.size, 5);
      assert.deepEqual([...(await result.file.readRange(1, 3))], [2, 3]);
    }
  });

  it('reports a dismissed chooser as cancelled', async () => {
    const { fire, input } = createInput();
    const choice = chooseTrackWithInput(input);

    fire('cancel');

    assert.deepEqual(await choice, { status: 'cancelled' });
  });
});
