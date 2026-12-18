import type { DriveAudioSource } from './rehearsal-domain.ts';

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

/**
 * A composite's length changes when a stem is added, removed or offset, while
 * its loops and markers keep the positions they were saved with
 * (composite-loops-and-markers 3.2). They are pulled inside the current length
 * when read, and storage keeps the saved value, so a longer composite gets
 * them back.
 */
export const clampToCompositeLength = (
  positionMs: number,
  durationMs: number | undefined,
): number =>
  durationMs === undefined ? positionMs : Math.min(positionMs, durationMs);
