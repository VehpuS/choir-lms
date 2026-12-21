import {
  isCompositeSource,
  isYouTubeSource,
  type PlayableItem,
  type RepeatMode,
} from '@org/audio-library-models';

import type { EngineLoop } from '../engine/composite-engine';
import { shouldRepeatSingleItemPlayback } from '../../playback/utils/saved-track-playback-timeline';

/**
 * The range the engine should wrap by itself (design Decision 5 and spike 1.1
 * item 8), or null when the playback effects handle the end: a loop of a
 * composite or of a YouTube track, or a whole one, repeating on its own (a
 * YouTube engine checks its range every quarter second, external-music-sources
 * task 3.4). In a playlist the end
 * advances the playlist, and without repeat the end stops, so neither loops.
 */
export const resolveCompositeLoop = (options: {
  item: PlayableItem | null;
  repeatMode: RepeatMode;
  isInPlaylistSession: boolean;
}): EngineLoop | null => {
  const { item } = options;

  if (
    !item ||
    !(isCompositeSource(item.source) || isYouTubeSource(item.source)) ||
    options.isInPlaylistSession ||
    !shouldRepeatSingleItemPlayback(options.repeatMode)
  ) {
    return null;
  }

  const endMs = item.range.endMs ?? item.source.durationMs ?? null;

  return endMs !== null && endMs > item.range.startMs
    ? { startMs: item.range.startMs, endMs }
    : null;
};
