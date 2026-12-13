import type { DriveAudioSource } from '@org/audio-library-models';
import { useSyncExternalStore } from 'react';

import type { SaveQueue } from './save-queue';
import type { SaveQueueSnapshot } from './save-queue-types';
import type { SourceSaveFile, StartedSave } from './source-save';

type Listener = () => void;

/** What the app needs to start a save; set by the Library controller. */
export type OfflineSaveStarter = {
  startSave: (sources: readonly DriveAudioSource[]) => StartedSave;
  toFile: (source: DriveAudioSource) => SourceSaveFile;
};

export type OfflineSaveSessionState = {
  /** The save running now, if any. */
  queue: SaveQueue<SourceSaveFile> | null;
  /** Whether its progress view is showing (else the shell's indicator is). */
  isViewOpen: boolean;
  /** How the last save ended, until it is dismissed. */
  finish: SaveQueueSnapshot | null;
};

export type KeepInSaveResult = {
  /** The files that joined; files already in the save are not added twice. */
  added: number;
  finished: Promise<SaveQueueSnapshot>;
  /** True when the files joined a save that was already running. */
  joined: boolean;
};

const IDLE_STATE: OfflineSaveSessionState = {
  finish: null,
  isViewOpen: false,
  queue: null,
};

/**
 * The one save the app runs at a time. Every `Keep offline` goes through it:
 * the first starts a save, later ones join it, so a file is never downloaded
 * twice at once. The save does not belong to the screen that started it: its
 * view can be hidden and reopened, and it keeps going while the person moves
 * around the app.
 */
export const createOfflineSaveSession = () => {
  const listeners = new Set<Listener>();
  let starter: OfflineSaveStarter | null = null;
  let current: StartedSave | null = null;
  // Only a save someone asked to watch (a bulk keep) reports its end; a
  // single file's keep shows on its row instead.
  let announcesFinish = false;
  let state = IDLE_STATE;

  const update = (patch: Partial<OfflineSaveSessionState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => {
      listener();
    });
  };

  const end = (started: StartedSave, snapshot: SaveQueueSnapshot | null) => {
    if (current !== started) {
      return;
    }

    current = null;
    update({
      finish: announcesFinish ? snapshot : null,
      isViewOpen: false,
      queue: null,
    });
    announcesFinish = false;
  };

  return {
    configure: (next: OfflineSaveStarter | null) => {
      starter = next;
    },
    getState: () => state,
    subscribe: (listener: Listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    /** Keeps `sources` offline in the running save, or in a new one. */
    keep(
      sources: readonly DriveAudioSource[],
      options: { openView: boolean },
    ): KeepInSaveResult | null {
      if (!starter) {
        return null;
      }

      announcesFinish ||= options.openView;

      const added = current?.queue.add(sources.map(starter.toFile));

      if (current && added) {
        update({
          finish: null,
          isViewOpen: state.isViewOpen || options.openView,
        });

        return {
          added: added.length,
          finished: current.finished,
          joined: true,
        };
      }

      const started = starter.startSave(sources);

      current = started;
      update({
        finish: null,
        isViewOpen: options.openView,
        queue: started.queue,
      });
      started.finished.then(
        (snapshot) => {
          end(started, snapshot);
        },
        () => {
          end(started, null);
        },
      );

      return {
        added: started.queue.getSnapshot().files.total,
        finished: started.finished,
        joined: false,
      };
    },
    /** Takes a file out of the running save; true when it was in it. */
    cancel: (driveFileId: string) =>
      current?.queue.cancelFile(driveFileId) ?? false,
    isSaving: (driveFileId: string) => current?.queue.has(driveFileId) ?? false,
    openView: () => {
      if (state.queue) {
        update({ isViewOpen: true });
      }
    },
    hideView: () => {
      update({ isViewOpen: false });
    },
    dismissFinish: () => {
      update({ finish: null });
    },
  };
};

export type OfflineSaveSession = ReturnType<typeof createOfflineSaveSession>;

export const offlineSaveSession = createOfflineSaveSession();

export const useOfflineSaveSession = (
  session: OfflineSaveSession = offlineSaveSession,
): OfflineSaveSessionState =>
  useSyncExternalStore(session.subscribe, session.getState, session.getState);
