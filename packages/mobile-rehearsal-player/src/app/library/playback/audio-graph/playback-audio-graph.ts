import type { LeadInAudioContext } from '../../intro/lead-in/lead-in-sound';
import type { PlaybackAudioGraph } from './playback-audio-graph-core';

export type SharedPlaybackContext = LeadInAudioContext & {
  createMediaElementSource: (element: never) => {
    connect: (destination: never) => unknown;
    disconnect: (destination: never) => unknown;
  };
};

/**
 * Native plays through the track player, with no Web Audio graph; the web
 * graph is in `playback-audio-graph.web.ts`.
 */
export const getPlaybackAudioGraph = (): PlaybackAudioGraph<
  SharedPlaybackContext,
  object
> | null => {
  return null;
};
