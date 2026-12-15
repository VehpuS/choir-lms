import { logDebug } from '../debug-log/debug-log-instance';

/**
 * The rate the app asks playback contexts for. An iPhone gives a new
 * `AudioContext` the sample rate of its output at that moment, and with
 * Bluetooth earbuds in their hands-free mode (a microphone open) that is
 * 16 kHz: everything the context plays is then limited to 8 kHz, which is the
 * thin, cheap-speaker sound, for as long as the context lives. Asking for a
 * rate makes the context independent of the route it was created on (seen in a
 * debug log: the engine's context was running at 16 kHz,
 * clear-playback-while-listening design Findings 7).
 */
export const PLAYBACK_SAMPLE_RATE = 48_000;

type ContextConstructor<Context> = new (options?: {
  sampleRate?: number;
}) => Context;

/** A playback context at `PLAYBACK_SAMPLE_RATE`, or the browser's own where it refuses that. */
export const createPlaybackAudioContext = <Context extends object>(
  Constructor: ContextConstructor<Context>,
  purpose: string,
): Context => {
  let requested: number | null = PLAYBACK_SAMPLE_RATE;
  let context: Context;

  try {
    context = new Constructor({ sampleRate: PLAYBACK_SAMPLE_RATE });
  } catch (error) {
    requested = null;
    logDebug('audio-context', 'rate-refused', { purpose, error });
    context = new Constructor();
  }

  const { sampleRate, state } = context as {
    sampleRate?: number;
    state?: string;
  };

  // A suspended or interrupted context is silence or a cut, which the page
  // can see even when the headset's route cannot be.
  (
    context as {
      addEventListener?: (type: string, listener: () => void) => void;
    }
  ).addEventListener?.('statechange', () =>
    logDebug('audio-context', 'state', {
      purpose,
      state: (context as { state?: string }).state ?? null,
    }),
  );

  logDebug('audio-context', 'created', {
    purpose,
    requested,
    sampleRate: sampleRate ?? null,
    state: state ?? null,
  });

  return context;
};
