import { Platform } from 'react-native';

import { isDeviceOffline } from '../offline/device-connection';
import { readKeptScore, refreshKeptScore } from '../offline/read-kept-score';
import { createSheetMusicLoader } from './sheet-music-loader';

/**
 * The app's sheet music loader: Drive with the current token, kept offline
 * copies first when the device is offline, and CORS checks on web. The token is
 * read when a request starts, so a Drive reconnection is picked up without
 * rebuilding the loader.
 */
export const createAppSheetMusicLoader = (
  getDriveAccessToken: () => string | undefined,
) => {
  return createSheetMusicLoader({
    checksCors: Platform.OS === 'web',
    fetch: (input, init) => fetch(input, init),
    getDriveAccessToken,
    isOffline: isDeviceOffline,
    onDriveScoreLoaded: (fileId, bytes) => {
      void refreshKeptScore(fileId, bytes, getDriveAccessToken());
    },
    readStoredScore: readKeptScore,
  });
};
