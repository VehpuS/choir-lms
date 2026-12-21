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
