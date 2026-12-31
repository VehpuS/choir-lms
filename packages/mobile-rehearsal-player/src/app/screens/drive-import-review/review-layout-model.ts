import type { LayoutClass } from '../../routing/shell/layout-class';

/**
 * Where the import details sit: behind the summary bar (`stacked`), or always
 * open in a column beside the folder browser (`side-by-side`).
 */
export type DriveImportReviewLayout = 'side-by-side' | 'stacked';

/** From this window width up, the details fit beside a usable folder list. */
export const SIDE_BY_SIDE_MIN_WIDTH = 900;

export const resolveDriveImportReviewLayout = (options: {
  layoutClass: LayoutClass;
  windowWidth: number;
}): DriveImportReviewLayout =>
  options.layoutClass === 'wide-short' ||
  options.windowWidth >= SIDE_BY_SIDE_MIN_WIDTH
    ? 'side-by-side'
    : 'stacked';
