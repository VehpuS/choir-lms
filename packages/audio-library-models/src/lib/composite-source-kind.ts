import type { DriveAudioSource, PlayableItem } from './rehearsal-domain.ts';

/** What the composite checks read of an item: its kind and its source's type. */
type OwnedItemFields = Pick<PlayableItem, 'kind'> & {
  source: Pick<DriveAudioSource, 'mimeType'>;
};

/** The mime type of a composite's synthetic source (composite-tracks spike 1.1). */
export const COMPOSITE_MIME_TYPE = 'audio/x-composite';

/**
 * Whether a source is a composite's synthetic one. A loop of a composite is a
 * `loop` item over such a source, so the engine is chosen by the source and not
 * by the item kind.
 */
export const isCompositeSource = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): boolean => source.mimeType === COMPOSITE_MIME_TYPE;

/** Whether an item plays a composite's audio: the composite or one of its loops. */
export const isCompositeOwnedItem = (item: OwnedItemFields): boolean =>
  item.kind === 'composite' || isCompositeSource(item.source);

/** Whether an item plays the given composite's audio, as itself or a loop of it. */
export const isItemOfComposite = (
  item: OwnedItemFields & Pick<PlayableItem, 'sourceId'>,
  compositeId: string,
): boolean => isCompositeOwnedItem(item) && item.sourceId === compositeId;

/**
 * A composite's length changes when a stem is added, removed or offset, while
 * its loops and markers keep the positions they were saved with
 * (composite-loops-and-markers 3.2). They are pulled inside the current length
 * when read, and storage keeps the saved value, so a composite that only looks
 * shorter (a stem's track left the library) gets them back. When the user's
 * own stem edit makes it shorter, its loops are cut for good instead (6.4).
 */
export const clampToCompositeLength = (
  positionMs: number,
  durationMs: number | undefined,
): number =>
  durationMs === undefined ? positionMs : Math.min(positionMs, durationMs);
