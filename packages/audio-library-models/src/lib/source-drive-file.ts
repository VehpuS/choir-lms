import { isCompositeSource } from './composite-playable.ts';
import type { DriveAudioSource } from './rehearsal-domain.ts';
import { isYouTubeSource } from './youtube-source.ts';

/**
 * Whether a source has a Drive file to download, keep, probe or analyse. A
 * composite's synthetic source and a YouTube video have none: each plays
 * through its own engine.
 */
export const hasDriveFile = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): boolean => !isCompositeSource(source) && !isYouTubeSource(source);
