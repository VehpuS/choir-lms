import type { CopyTools } from './copy-pages';

/** What became of a finished file. */
export type CopyDelivery =
  /** Saved, or handed to the app chosen in the share sheet. */
  | 'done'
  /** The share sheet was closed. */
  | 'dismissed'
  /** The share sheet opens only right after a press, and the last one was too long ago. */
  | 'needs-press';

/** The native app can't draw pages, so it offers no copies. */
export const COPIES_SUPPORTED = false;

/** Undefined in the native app, which has no canvas to draw pages on. */
export const createCopyTools = (): CopyTools | undefined => undefined;

/** True where a file leaves through the share sheet rather than as a download. */
export const sharesFiles = (): boolean => false;

export const deliverCopy: (
  fileName: string,
  blob: Blob,
) => Promise<CopyDelivery> = async () => {
  throw new Error('Saving a copy is only available on the web build.');
};
