import type { ShareOutcome } from './debug-log-native-share';

type ShareScope = {
  Blob?: new (parts: string[], options: { type: string }) => unknown;
  URL?: {
    createObjectURL: (blob: unknown) => string;
    revokeObjectURL: (url: string) => void;
  };
  document?: {
    createElement: (tag: string) => {
      href?: string;
      download?: string;
      value?: string;
      style?: { position?: string; opacity?: string };
      click?: () => void;
      select?: () => void;
      remove?: () => void;
    };
    body?: { appendChild: (node: unknown) => void };
    execCommand?: (command: string) => boolean;
  };
  navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } };
};

const scope = () => globalThis as unknown as ShareScope;
const REVOKE_DELAY_MS = 10_000;

export const canShareDebugLog = (): boolean => scope().document !== undefined;

/** How the log leaves the device: a file download, or the share sheet. */
export const debugLogTakeAway: 'download' | 'share-sheet' = 'download';

/** The most text the share and the copy can carry; undefined for no limit. */
export const debugLogShareMaxChars: number | undefined = undefined;

/** The web saves a file instead (`downloadDebugLog`). */
export const shareDebugLog = async (
  _text: string,
  _fileName: string,
): Promise<ShareOutcome> => 'failed';

/** Saves the log as a file (iPhone: Files > Downloads). */
export const downloadDebugLog = (text: string, fileName: string): boolean => {
  const { Blob: BlobConstructor, URL: Urls, document } = scope();

  if (!BlobConstructor || !Urls || !document?.body) {
    return false;
  }

  const url = Urls.createObjectURL(
    new BlobConstructor([text], { type: 'application/json' }),
  );
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click?.();
  link.remove?.();
  // Revoking at once can cancel the download on some browsers.
  setTimeout(() => Urls.revokeObjectURL(url), REVOKE_DELAY_MS);

  return true;
};

/** Puts the log on the clipboard; false when the browser refuses both ways. */
export const copyDebugLog = async (text: string): Promise<boolean> => {
  const { navigator, document } = scope();

  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);

      return true;
    }
  } catch {
    // Refused (no permission, or not in a tap): try the older way.
  }

  try {
    const field = document?.createElement('textarea');

    if (!field || !document?.body) {
      return false;
    }

    field.value = text;
    field.style = { position: 'fixed', opacity: '0' };
    document.body.appendChild(field);
    field.select?.();

    const copied = document.execCommand?.('copy') ?? false;

    field.remove?.();

    return copied;
  } catch {
    return false;
  }
};
