/**
 * Where the slot's top sits in the scroll content, from window positions
 * measured at the same moment as the scroll offset.
 */
export const resolveStickyHeaderSlotContentTop = ({
  scrollOffsetY,
  slotWindowY,
  viewportWindowY,
}: {
  scrollOffsetY: number;
  slotWindowY: number;
  viewportWindowY: number;
}): number => slotWindowY - viewportWindowY + scrollOffsetY;

/**
 * The scroll offset at this moment. On web the scroll element is asked, since
 * its offset can change before its scroll event arrives (a folder swapped for
 * a shorter one, a tab shown again); native has only the last event's offset.
 */
export const resolveCurrentScrollOffsetY = ({
  lastEventOffsetY,
  scrollableNode,
}: {
  lastEventOffsetY: number;
  scrollableNode: unknown;
}): number =>
  typeof scrollableNode === 'object' &&
  scrollableNode !== null &&
  'scrollTop' in scrollableNode &&
  typeof scrollableNode.scrollTop === 'number'
    ? scrollableNode.scrollTop
    : lastEventOffsetY;

// Half a point keeps a header resting exactly at the top (offset 0, top 0)
// in place, and absorbs sub-pixel rounding between the two measurements.
const PIN_TOLERANCE = 0.5;

/**
 * The header pins once the list has scrolled past the slot's own top, so its
 * place in the list would be above the visible area.
 */
export const resolveStickyHeaderPinned = ({
  scrollOffsetY,
  slotContentTop,
}: {
  scrollOffsetY: number;
  slotContentTop: number | null;
}): boolean =>
  slotContentTop !== null && scrollOffsetY > slotContentTop + PIN_TOLERANCE;
