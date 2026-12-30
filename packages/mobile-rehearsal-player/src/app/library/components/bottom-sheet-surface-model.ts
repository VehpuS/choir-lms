import type { ViewStyle } from 'react-native';

/**
 * `content`: the sheet is as tall as what it holds (most sheets). `tall`: one
 * fixed height whatever it holds, so a picker's footer never moves while the
 * user browses (unified-folder-browser design Decision 4).
 */
export type BottomSheetSize = 'content' | 'tall';

/** The gap a tall sheet leaves above it, below the top safe area. */
export const TALL_SHEET_TOP_GAP = 96;

/**
 * A tall sheet fills the space under the gap; the surface's height cap still
 * applies, and a keyboard shrinks it with the space. A side sheet is already
 * full height, and room kept for a small video takes the gap's place.
 */
export const resolveBottomSheetSizeStyle = (
  size: BottomSheetSize,
  isSideSheet: boolean,
  hasVideoAbove = false,
): ViewStyle | null => {
  if (size === 'content' || isSideSheet) {
    return null;
  }

  return { flex: 1, marginTop: hasVideoAbove ? 0 : TALL_SHEET_TOP_GAP };
};
