import type { LayoutClass } from '../../../../routing/shell/layout-class';

/**
 * What the account card keeps clear of, in points. In the wide-short layout (a
 * phone on its side) that is the header it hangs from and a small margin. In the
 * compact layout it is also the bottom dock, which paints over the card: the tab
 * bar, and the mini-player while a track is open.
 */
export const ACCOUNT_MENU_RESERVED_HEIGHT: Record<LayoutClass, number> = {
  compact: 192,
  'wide-short': 80,
};

/**
 * The tallest the account card may be. Its actions can be taller than the room
 * between the header and the dock, on a phone on its side or a short phone in a
 * browser, so the card scrolls inside this height and every action stays
 * reachable.
 */
export const getAccountMenuMaxHeight = (
  layoutClass: LayoutClass,
  windowHeight: number,
): number =>
  Math.max(windowHeight - ACCOUNT_MENU_RESERVED_HEIGHT[layoutClass], 0);
