/**
 * Taking the log off a phone running the native app (in-app-debug-log F2): the
 * system share sheet (mail, messages, Files, Drive) and the clipboard. The
 * platform calls are passed in, so this is tested without a phone.
 */

/** Android hands shared text to the other app in one message, which has a size limit. */
export const NATIVE_SHARE_MAX_CHARS = 250_000;

export type ShareSheetResult = { action: string };

export type NativeShareDependencies = {
  /** React Native's `Share.share`. */
  openShareSheet: (content: {
    message: string;
    title: string;
  }) => Promise<ShareSheetResult | undefined>;
  /** `expo-clipboard`'s `setStringAsync`. */
  setClipboard: (text: string) => Promise<boolean>;
};

export type ShareOutcome = 'shared' | 'dismissed' | 'failed';

/** `Share.share`'s answer when the person closed the sheet without choosing. */
const DISMISSED_ACTION = 'dismissedAction';

export const createNativeDebugLogShare = (
  dependencies: NativeShareDependencies,
) => ({
  share: async (text: string, fileName: string): Promise<ShareOutcome> => {
    try {
      const result = await dependencies.openShareSheet({
        message: text,
        title: fileName,
      });

      return result?.action === DISMISSED_ACTION ? 'dismissed' : 'shared';
    } catch {
      return 'failed';
    }
  },
  copy: async (text: string): Promise<boolean> => {
    try {
      return await dependencies.setClipboard(text);
    } catch {
      return false;
    }
  },
});
