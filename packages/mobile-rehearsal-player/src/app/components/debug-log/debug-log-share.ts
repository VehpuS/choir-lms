import { Share } from 'react-native';

import {
  createNativeDebugLogShare,
  NATIVE_SHARE_MAX_CHARS,
  type ShareOutcome,
} from './debug-log-native-share';

/**
 * Native (in-app-debug-log F2): no download, so the log goes out through the
 * system share sheet or the clipboard, cut to the newest events that fit.
 */
export const canShareDebugLog = (): boolean => true;

/** How the log leaves the device: a file download, or the share sheet. */
export const debugLogTakeAway: 'download' | 'share-sheet' = 'share-sheet';

/** The most text the share and the copy can carry; undefined for no limit. */
export const debugLogShareMaxChars: number | undefined = NATIVE_SHARE_MAX_CHARS;

const nativeShare = createNativeDebugLogShare({
  openShareSheet: (content) => Share.share(content),
  // Loaded on demand, so only a press of Copy loads the native module.
  setClipboard: async (text) => {
    const { setStringAsync } = await import('expo-clipboard');

    return setStringAsync(text);
  },
});

export const downloadDebugLog = (_text: string, _fileName: string): boolean =>
  false;

export const shareDebugLog = (
  text: string,
  fileName: string,
): Promise<ShareOutcome> => nativeShare.share(text, fileName);

export const copyDebugLog = (text: string): Promise<boolean> =>
  nativeShare.copy(text);
