import { createPlaybackAudioContext } from '../../../components/audio-session/create-playback-audio-context';
import type { LeadInAudioContext } from '../../intro/lead-in/lead-in-sound';
import {
  createPlaybackAudioGraph,
  type PlaybackAudioGraph,
} from './playback-audio-graph-core';

/**
 * The browser's playback context, as the pitch shifter and the lead-in use it.
 * The app's TypeScript config carries no DOM library, so it is described
 * structurally.
 */
export type SharedPlaybackContext = LeadInAudioContext & {
  createMediaElementSource: (element: never) => {
    connect: (destination: never) => unknown;
    disconnect: (destination: never) => unknown;
  };
};

type WebScope = {
  AudioContext?: new (options?: {
    sampleRate?: number;
  }) => SharedPlaybackContext;
};

let shared: PlaybackAudioGraph<SharedPlaybackContext, object> | null = null;

/** The page's one playback graph, or null where Web Audio is missing. */
export const getPlaybackAudioGraph = () => {
  const AudioContextConstructor = (globalThis as unknown as WebScope)
    .AudioContext;

  if (!AudioContextConstructor) {
    return null;
  }

  shared ??= createPlaybackAudioGraph<SharedPlaybackContext, object>({
    createAudioContext: () =>
      createPlaybackAudioContext(AudioContextConstructor, 'playback-graph'),
  });

  return shared;
};
