import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { debugLogId } from '../../../components/debug-log/debug-log-core';
import {
  describeSaveQueueChange,
  followSaveSessionInLog,
} from './save-queue-debug-log';
import {
  IDLE_SAVE_QUEUE_SNAPSHOT,
  type SaveQueueSnapshot,
} from './save-queue-types';

const snapshot = (patch: Partial<SaveQueueSnapshot>): SaveQueueSnapshot => ({
  ...IDLE_SAVE_QUEUE_SNAPSHOT,
  ...patch,
});

const running = snapshot({
  bytes: { done: 100, total: 1000, unknownSizeFiles: 0 },
  files: { downloading: 2, failed: 0, kept: 1, scoresSkipped: 0, total: 3 },
  status: 'running',
});

describe('describeSaveQueueChange', () => {
  it('writes a status change with the progress so far', () => {
    const paused = {
      ...running,
      pauseReason: 'offline' as const,
      status: 'paused' as const,
    };

    assert.deepEqual(describeSaveQueueChange(running, paused), [
      {
        event: 'status',
        data: {
          bytesDone: 100,
          bytesTotal: 1000,
          failed: 0,
          kept: 1,
          pauseReason: 'offline',
          status: 'paused',
          stopReason: null,
          total: 3,
        },
      },
    ]);
  });

  it('writes nothing while only bytes arrive', () => {
    assert.deepEqual(
      describeSaveQueueChange(running, {
        ...running,
        bytes: { ...running.bytes, done: 600 },
      }),
      [],
    );
  });

  it('writes each new failure by a hash of its file, with its name cut out', () => {
    const failed = {
      ...running,
      failures: [
        {
          driveFileId: 'drive-file-1',
          message: 'Alto Part.mp3: quota exceeded',
          name: 'Alto Part.mp3',
          reason: 'storage-full' as const,
        },
      ],
    };
    const events = describeSaveQueueChange(running, failed);

    assert.deepEqual(events, [
      {
        event: 'file-failed',
        data: {
          error: '…name…: quota exceeded',
          file: debugLogId('drive-file-1'),
          reason: 'storage-full',
        },
      },
    ]);
    assert.ok(!JSON.stringify(events).includes('drive-file-1'));
    assert.deepEqual(describeSaveQueueChange(failed, failed), []);
  });

  it('writes files joining a running save, not the first files of a save', () => {
    assert.deepEqual(
      describeSaveQueueChange(running, {
        ...running,
        files: { ...running.files, total: 5 },
      }),
      [{ event: 'files-added', data: { added: 2, total: 5 } }],
    );
    assert.equal(
      describeSaveQueueChange(IDLE_SAVE_QUEUE_SNAPSHOT, running).some(
        ({ event }) => event === 'files-added',
      ),
      false,
    );
  });
});

const createFakeQueue = (initial: SaveQueueSnapshot) => {
  const listeners = new Set<() => void>();
  let current = initial;

  return {
    getSnapshot: () => current,
    publish(next: SaveQueueSnapshot) {
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    listenerCount: () => listeners.size,
  };
};

const createFakeSession = () => {
  const listeners = new Set<() => void>();
  let state: {
    queue: ReturnType<typeof createFakeQueue> | null;
    resumed: boolean;
  } = { queue: null, resumed: false };

  return {
    getState: () => state,
    set(next: typeof state) {
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
};

describe('followSaveSessionInLog', () => {
  it('follows each save from its start to its end, then lets it go', () => {
    const events: Array<[string, string, unknown]> = [];
    const session = createFakeSession();
    const stop = followSaveSessionInLog(session, (area, event, data) =>
      events.push([area, event, data]),
    );
    const queue = createFakeQueue(running);

    session.set({ queue, resumed: true });
    queue.publish({ ...running, status: 'finished' });
    session.set({ queue: null, resumed: false });

    assert.deepEqual(
      events.map(([area, event, data]) => [
        area,
        event,
        (data as { status?: string; resumed?: boolean }).status ??
          (data as { resumed?: boolean }).resumed,
      ]),
      [
        ['offline-save', 'save-started', true],
        ['offline-save', 'status', 'running'],
        ['offline-save', 'status', 'finished'],
      ],
    );
    assert.equal(queue.listenerCount(), 0);
    stop();
  });
});
