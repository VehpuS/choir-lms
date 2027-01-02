import type { CopyCanvas } from './copy-types';

/** The native app draws no pages (see `copy-tools`). */
export const CopyPreview = (_props: { pages: readonly CopyCanvas[] }): null =>
  null;
