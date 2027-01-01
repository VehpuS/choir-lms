import { persistentAudioCache } from '../playback/audio-cache';
import { savedTrackAudioCache } from '../playback/utils/saved-track-audio-cache';
import { stopKeepingSheetMusic } from './offline-actions';
import { createOfflineStorageService } from './offline-storage-service';
import { offlineSaveSession } from './save-queue/offline-save-session';

/** The one removal service the app shares (the offline files view, sign-out). */
export const offlineStorageService = createOfflineStorageService({
  cache: persistentAudioCache,
  memory: savedTrackAudioCache,
  stopSaving: () => {
    offlineSaveSession.discard();
    stopKeepingSheetMusic();
  },
});
