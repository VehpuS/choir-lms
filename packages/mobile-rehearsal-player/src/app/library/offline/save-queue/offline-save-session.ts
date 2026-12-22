import type { DriveAudioSource } from '@org/audio-library-models';
import { useSyncExternalStore } from 'react';

import { logDebug } from '../../../components/debug-log/debug-log-instance';
import type { SaveQueue } from './save-queue';
import type { SaveJobKeeper } from './save-job-keeper';
import { createSaveJobKeeper } from './save-job-keeper';
import { partialStore } from '../partials/partial-store';
import type { PartialStore } from '../partials/partial-store-types';
import { getBrowserSaveJobStorage } from './save-job-record';
import { followSaveSessionInLog } from './save-queue-debug-log';
import type { SaveQueueSnapshot, SaveStartOptions } from './save-queue-types';
import type { SourceSaveFile, StartedSave } from './source-save';

type Listener = () => void;

/** What the app needs to start a save; set by the Library controller. */
export type OfflineSaveStarter = {
  startSave: (
    sources: readonly DriveAudioSource[],
    options?: SaveStartOptions,
  ) => StartedSave;
  toFile: (source: DriveAudioSource) => SourceSaveFile;
};

export type OfflineSaveSessionState = {
  /** The save running now, if any. */
  queue: SaveQueue<SourceSaveFile> | null;
  /** Whether its progress view is showing (else the shell's indicator is). */
  isViewOpen: boolean;
  /** How the last save ended, until it is dismissed. */
  finish: SaveQueueSnapshot | null;
  /** The save was picked up from an earlier launch. */
  resumed: boolean;
};

/** What `restoreUnfinished` found. */
export type RestoreOutcome =
  /** Picked up and running (or held, as the person left it). */
  | 'resumed'
  /** Another open tab is running it; try again later. */
  | 'busy'
  /** Nothing to pick up, or a save is running already. */
  | 'none';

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
  resumed: false,
};

/**
 * The one save the app runs at a time. Every `Keep offline` goes through it:
 * the first starts a save, later ones join it, so a file is never downloaded
 * twice at once. The save does not belong to the screen that started it: its
 * view can be hidden and reopened, and it keeps going while the person moves
 * around the app. With a `keeper` the save is written down as it goes, so it
 * can be picked up after the app is closed (`restoreUnfinished`).
 */
export const createOfflineSaveSession = (
  options: {
    keeper?: SaveJobKeeper;
    /** Part-way files; dropped once no save can continue them. */
    partials?: Pick<PartialStore, 'clear'>;
  } = {},
) => {
  const { keeper, partials } = options;
  const clearPartials = () => {
    partials?.clear().catch(() => undefined);
  };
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
    keeper?.end(started.queue);
    // A paused or held save never ends here, so its parts stay for later.
    clearPartials();
    update({
      finish: announcesFinish ? snapshot : null,
      isViewOpen: false,
      queue: null,
      resumed: false,
    });
    announcesFinish = false;
  };

  const begin = (
    started: StartedSave,
    patch: Pick<OfflineSaveSessionState, 'isViewOpen' | 'resumed'>,
  ) => {
    current = started;
    keeper?.follow(started.queue as SaveQueue);
    update({ ...patch, finish: null, queue: started.queue });
    started.finished.then(
      (snapshot) => {
        end(started, snapshot);
      },
      () => {
        end(started, null);
      },
    );

    return started;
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

      const started = begin(starter.startSave(sources), {
        isViewOpen: options.openView,
        resumed: false,
      });

      return {
        added: started.queue.getSnapshot().files.total,
        finished: started.finished,
        joined: false,
      };
    },
    /**
     * Picks up the save an earlier launch left unfinished. `findSource` looks
     * each file up in the library; files no longer there are left out.
     */
    restoreUnfinished(
      findSource: (driveFileId: string) => DriveAudioSource | undefined,
    ): RestoreOutcome {
      const record = keeper?.read();

      if (!starter || !keeper || current || !record) {
        return 'none';
      }

      if (!keeper.isFree(record)) {
        return 'busy';
      }

      const sources = record.files.flatMap(({ driveFileId }) => {
        const source = findSource(driveFileId);

        return source ? [source] : [];
      });

      if (sources.length === 0) {
        keeper.discard();
        clearPartials();

        return 'none';
      }

      announcesFinish = true;
      begin(
        starter.startSave(sources, {
          carried: record.carried,
          startPaused: record.isPausedByUser,
        }),
        { isViewOpen: false, resumed: true },
      );

      return 'resumed';
    },
    /** Holds the running save until `resumeSave`, even across a relaunch. */
    pauseSave: () => current?.queue.pauseByUser() ?? false,
    resumeSave: () => current?.queue.resumeByUser() ?? false,
    /** Stops the save and forgets it (Clear all, forgetting the session). */
    discard() {
      current?.queue.stop();
      keeper?.discard();
      clearPartials();
    },
    /** The page is going away; the next launch picks the save up at once. */
    release: () => {
      keeper?.release();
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

const createOwnerId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const offlineSaveSession = createOfflineSaveSession({
  keeper: createSaveJobKeeper({
    clearInterval: (handle) => {
      clearInterval(handle as ReturnType<typeof setInterval>);
    },
    now: () => Date.now(),
    ownerId: createOwnerId(),
    setInterval: (callback, delayMs) => setInterval(callback, delayMs),
    storage: getBrowserSaveJobStorage(),
  }),
  partials: partialStore,
});

// Keeping files offline is written to the debug log (a no-op until a person
// turns recording on).
followSaveSessionInLog(offlineSaveSession, logDebug);

// A reload or a closed tab frees the save for the next launch at once.
const page = globalThis as {
  addEventListener?: (type: string, listener: () => void) => void;
};

if (typeof page.addEventListener === 'function') {
  page.addEventListener('pagehide', () => {
    offlineSaveSession.release();
  });
}

export const useOfflineSaveSession = (
  session: OfflineSaveSession = offlineSaveSession,
): OfflineSaveSessionState =>
  useSyncExternalStore(session.subscribe, session.getState, session.getState);
