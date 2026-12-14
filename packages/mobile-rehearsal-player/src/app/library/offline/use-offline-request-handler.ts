import type { NamedLoop } from '@org/audio-library-models';
import { useEffect, useRef } from 'react';

import type { DriveAudioSource } from '@org/audio-library-models';
import {
  subscribeToSavedItemRequests,
  type SavedItemRequest,
} from '../components/saved-item-menu/saved-item-requests';
import { keepSourceOffline, removeSourceOffline } from './offline-actions';
import { setOfflineBatchRunner } from './offline-batch';
import { offlineSaveSession } from './save-queue/offline-save-session';
import type { SaveStartOptions } from './save-queue/save-queue-types';
import { useRestoreUnfinishedSave } from './save-queue/use-restore-unfinished-save';
import {
  describeSingleKeepIssue,
  SCORES_SKIPPED_MESSAGE,
} from './save-queue/single-keep-issue';
import {
  startSourceSave,
  toOfflineBatchResultFor,
  toSourceSaveFile,
} from './save-queue/source-save';
import { launchCacheRepair } from '../playback/audio-cache';
import { findSourcesWithNewScores } from './kept-score-changes';
import { subscribeToDismissOfflineIssue } from './offline-issue-requests';
import { shouldReportScoreIssue } from './reported-score-issues';
import { offlineStateStore } from './offline-state';

type OfflineRequestHandlerOptions = {
  accessToken?: string;
  clearIssue: () => void;
  /** While true the library is still loading, so no save is picked up yet. */
  isLibraryLoading?: boolean;
  reportIssue: (source: DriveAudioSource, error: unknown) => void;
  savedLibrarySources: readonly DriveAudioSource[];
  savedLoops: readonly NamedLoop[];
};

const findSource = (
  request: SavedItemRequest,
  options: OfflineRequestHandlerOptions,
) => {
  if (request.kind === 'track') {
    return options.savedLibrarySources.find(({ id }) => id === request.id);
  }

  // A loop plays its track's file, so it keeps that file.
  const loop = options.savedLoops.find(({ id }) => id === request.id);

  return options.savedLibrarySources.find(({ id }) => id === loop?.sourceId);
};

/**
 * Runs `Keep offline` / `Remove from offline` for menus anywhere in the app.
 * A failed keep is reported through the saved library's issue, the same
 * place a failed save or removal appears.
 */
export const useOfflineRequestHandler = (
  options: OfflineRequestHandlerOptions,
) => {
  const latest = useRef(options);

  latest.current = options;

  // Every keep runs in the app's one save, which this controller sets up
  // since it holds the Drive session; bulk and folder actions reach it
  // through the runner.
  useEffect(() => {
    const isStored = (driveFileId: string) =>
      offlineStateStore.getState(driveFileId) === 'available';
    const startSave = (
      sources: readonly DriveAudioSource[],
      startOptions?: SaveStartOptions,
    ) => {
      return startSourceSave(
        sources,
        {
          getAccessToken: () => latest.current.accessToken,
          isStored,
          keepSource: keepSourceOffline,
          markQueued: offlineStateStore.markQueued,
        },
        startOptions,
      );
    };

    offlineSaveSession.configure({
      startSave,
      toFile: (source) => toSourceSaveFile(source, isStored),
    });
    setOfflineBatchRunner({
      keepSources: async (sources) => {
        const started = offlineSaveSession.keep(sources, { openView: false });
        const ids = sources.map(({ driveFileId }) => driveFileId);

        if (!started) {
          return { failed: ids.length, kept: 0, notStored: 0 };
        }

        return toOfflineBatchResultFor(
          await started.finished,
          ids,
          (driveFileId) => offlineStateStore.getState(driveFileId) === 'kept',
        );
      },
      removeSources: async (sources) => {
        await Promise.all(
          sources.map((source) => {
            offlineSaveSession.cancel(source.driveFileId);

            return removeSourceOffline(source.driveFileId);
          }),
        );
      },
      startSave: (sources) => startSave(sources),
    });

    return () => {
      offlineSaveSession.configure(null);
      setOfflineBatchRunner(null);
    };
  }, []);

  // A kept track whose stored bytes the launch check had to remove (an
  // interrupted save left it half written) is kept again, once the library
  // and Drive are ready, so it is offline again without another tap.
  const isRekeepDone = useRef(false);
  const canRekeep =
    !options.isLibraryLoading &&
    options.savedLibrarySources.length > 0 &&
    Boolean(options.accessToken);

  useEffect(() => {
    if (!canRekeep || isRekeepDone.current) {
      return;
    }

    isRekeepDone.current = true;
    void launchCacheRepair.then(({ keptTracksRemoved }) => {
      const sources = latest.current.savedLibrarySources.filter((source) =>
        keptTracksRemoved.includes(source.driveFileId),
      );

      if (sources.length > 0) {
        offlineSaveSession.keep(sources, { openView: false });
      }
    });
  }, [canRekeep]);

  useRestoreUnfinishedSave({
    isLibraryLoading: options.isLibraryLoading ?? false,
    sources: options.savedLibrarySources,
  });

  // A score added to a track that is already kept is kept with it, without
  // another Keep offline. The first pass only records what is there.
  const scoreKeysRef = useRef(new Map<string, string>());

  useEffect(() => {
    const { accessToken, reportIssue } = latest.current;
    const changed = findSourcesWithNewScores(
      options.savedLibrarySources,
      scoreKeysRef.current,
      (driveFileId) => offlineStateStore.getState(driveFileId) === 'kept',
    );

    if (!accessToken) {
      return;
    }

    for (const source of changed) {
      keepSourceOffline(source, accessToken).then(
        (result) => {
          if (result === 'kept-partial' && shouldReportScoreIssue(source)) {
            reportIssue(source, new Error(SCORES_SKIPPED_MESSAGE));
          }
        },
        (error: unknown) => {
          reportIssue(source, error);
        },
      );
    }
  }, [options.savedLibrarySources]);

  useEffect(() => {
    return subscribeToDismissOfflineIssue(() => {
      latest.current.clearIssue();
    });
  }, []);

  useEffect(() => {
    return subscribeToSavedItemRequests((request) => {
      if (
        request.action !== 'keep-offline' &&
        request.action !== 'remove-offline'
      ) {
        return;
      }

      const current = latest.current;
      const source = findSource(request, current);

      if (!source) {
        return;
      }

      if (request.action === 'remove-offline') {
        // A file still waiting in the save leaves it instead.
        offlineSaveSession.cancel(source.driveFileId);
        void removeSourceOffline(source.driveFileId);

        return;
      }

      if (!current.accessToken) {
        current.reportIssue(
          source,
          new Error('Reconnect Google Drive and try again.'),
        );

        return;
      }

      current.clearIssue();

      // One file joins the app's save like any other keep; its row shows
      // the wait and the download, and a problem is reported for it alone.
      const started = offlineSaveSession.keep([source], { openView: false });

      void started?.finished.then((snapshot) => {
        const issue = describeSingleKeepIssue(snapshot, source.driveFileId, {
          isKept: offlineStateStore.getState(source.driveFileId) === 'kept',
        });

        if (issue) {
          latest.current.reportIssue(source, new Error(issue));
        }
      });
    });
  }, []);
};
