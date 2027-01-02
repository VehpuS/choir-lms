import { saveRecordingFile } from '../../recording/export/save-recording-file';
import type { CopyTools } from './copy-pages';
import type { CopyDelivery } from './copy-tools';
import type { CopyCanvas, CopyPath } from './copy-types';

// The app's TypeScript config carries no DOM library, so the slice of the
// browser used here is described structurally.
type ShareData = { files: readonly unknown[] };
type BrowserScope = {
  Blob: new (
    parts: readonly (Uint8Array | string)[],
    options: { type: string },
  ) => Blob;
  File?: new (
    parts: readonly Blob[],
    name: string,
    options: { type: string },
  ) => unknown;
  Path2D: new (path: string) => CopyPath;
  document: { createElement(tag: 'canvas'): CopyCanvas };
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
};

const scope = () => globalThis as unknown as BrowserScope;

export const COPIES_SUPPORTED = true;

// Long enough for the browser to draw the progress and take a press.
const REST_MS = 16;
// A computer's share sheet is a detour; there a file is a download.
const TOUCH_QUERY = '(pointer: coarse)';
const DISMISSED_ERROR = 'AbortError';
const NEEDS_PRESS_ERROR = 'NotAllowedError';

export const createBlob = (
  parts: readonly (Uint8Array | string)[],
  type: string,
): Blob => new (scope().Blob)(parts, { type });

export const createCopyTools = (): CopyTools => ({
  createBlob,
  createCanvas: () => scope().document.createElement('canvas'),
  createPath: (path) => new (scope().Path2D)(path),
  rest: () => new Promise((resolve) => setTimeout(resolve, REST_MS)),
});

const toShareData = (fileName: string, blob: Blob): ShareData | undefined => {
  const { File, matchMedia, navigator } = scope();

  if (!File || !navigator?.share || !matchMedia?.(TOUCH_QUERY).matches) {
    return undefined;
  }

  const data = { files: [new File([blob], fileName, { type: blob.type })] };

  return navigator.canShare?.(data) ? data : undefined;
};

export const sharesFiles = (): boolean =>
  toShareData('a.pdf', createBlob([], 'application/pdf')) !== undefined;

/** Hands the file to the share sheet on a phone or tablet, or downloads it. */
export const deliverCopy = async (
  fileName: string,
  blob: Blob,
): Promise<CopyDelivery> => {
  const data = toShareData(fileName, blob);

  if (!data) {
    await saveRecordingFile(fileName, blob);

    return 'done';
  }

  try {
    await scope().navigator?.share?.(data);

    return 'done';
  } catch (error) {
    const { name } = error as { name?: string };

    if (name === DISMISSED_ERROR) {
      return 'dismissed';
    }

    if (name === NEEDS_PRESS_ERROR) {
      return 'needs-press';
    }

    throw error;
  }
};
