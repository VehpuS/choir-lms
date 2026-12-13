// The page's audio session, where the browser has one (iOS Safari 16.4 and
// later; the Audio Session API, `navigator.audioSession`). iOS has a type for
// each need, and the app wants two of them:
//  - `playback`: output only, and the one that keeps Web Audio audible with the
//    silent switch on. The piano asks for it while it is open and nothing is
//    capturing; without it the piano can be silent until a media element plays.
//  - `play-and-record`: the type for playing and capturing at once. The
//    microphone (pitch detection, recording) asks for it while it is open, so
//    the piano and the tracks stay audible while it listens, and recording over
//    a playing track works. `playback` has no input: a page that keeps it gets
//    "No microphone found".
// Capturing therefore wins over the piano's request, and the previous type is
// restored when neither applies. The app's TypeScript config has no DOM lib, so
// the slice used is structural.
type AudioSessionLike = { type: string };

export type AudioSessionLease = {
  /** Asks for it; harmless to repeat. */
  request: () => void;
  /** Lets go; harmless to repeat. */
  release: () => void;
};

const PLAYBACK = 'playback';
const PLAY_AND_RECORD = 'play-and-record';

/** Why the session type was looked at, for the debug log. */
export type SessionChangeReason =
  | 'capture-opened'
  | 'capture-closed'
  | 'piano-requested'
  | 'piano-released';

export type AudioSessionLog = (
  event: string,
  data: Record<string, string | number | boolean | null>,
) => void;

export const createAudioSessionArbiter = (
  getSession: () => AudioSessionLike | undefined,
  log: AudioSessionLog = () => undefined,
) => {
  let wantsPlayback = false;
  // One entry per open capture; each is released once.
  const holds = new Set<object>();
  let previousType: string | null = null;
  // Once a microphone has been open, the page rests at `playback`, not at the
  // type it had before (see `apply`).
  let hasCaptured = false;
  const captureListeners = new Set<() => void>();

  const setType = (
    session: AudioSessionLike,
    type: string,
    reason: SessionChangeReason,
  ) => {
    const from = session.type;

    try {
      session.type = type;
      log('type', {
        from,
        to: type,
        // What the browser kept, which can differ from what was asked.
        now: session.type,
        reason,
        captures: holds.size,
      });
    } catch (error) {
      // A browser that refuses the type; things go on as they were.
      log('type-refused', {
        from,
        asked: type,
        reason,
        error: error instanceof Error ? error.message : 'unknown',
      });
    }
  };

  const apply = (reason: SessionChangeReason) => {
    const session = getSession();

    if (!session) {
      return;
    }

    // Capturing needs input (and so wins over the piano's request); with no
    // capture the piano's request; otherwise nothing.
    const wanted =
      holds.size > 0 ? PLAY_AND_RECORD : wantsPlayback ? PLAYBACK : null;

    if (wanted !== null) {
      if (previousType === null) {
        previousType = session.type;
      }

      setType(session, wanted, reason);

      return;
    }

    if (previousType !== null) {
      // After a capture the page rests at `playback`, not `auto`. On iOS,
      // Safari keeps the session in play-and-record's call mode (Bluetooth
      // earbuds in their thin hands-free sound) after the microphone closes for
      // as long as something audible plays, and `auto` does not release it;
      // an explicit `playback` does, at once. Seen on a phone with the Sound
      // check (clear-playback-while-listening, design Findings 6).
      const type = hasCaptured ? PLAYBACK : previousType;

      previousType = null;
      setType(session, type, reason);
    }
  };

  // Only the edges matter to listeners: the first hold, and the last release.
  const notifyCapture = (wasCapturing: boolean) => {
    if (wasCapturing !== holds.size > 0) {
      captureListeners.forEach((listener) => listener());
    }
  };

  return {
    /** The piano: audible on the silent switch (`playback`) while nothing captures. */
    playbackLease: (): AudioSessionLease => ({
      request: () => {
        if (!wantsPlayback) {
          wantsPlayback = true;
          apply('piano-requested');
        }
      },
      release: () => {
        if (wantsPlayback) {
          wantsPlayback = false;
          apply('piano-released');
        }
      },
    }),
    /**
     * The microphone is open: the session is `play-and-record` until the
     * returned function is called (once), whatever else is playing.
     */
    holdCapture: (): (() => void) => {
      const hold = {};
      const wasCapturing = holds.size > 0;

      hasCaptured = true;
      holds.add(hold);
      log('capture', { open: true, captures: holds.size });
      apply('capture-opened');
      notifyCapture(wasCapturing);

      return () => {
        if (holds.delete(hold)) {
          log('capture', { open: false, captures: holds.size });
          apply('capture-closed');
          notifyCapture(true);
        }
      };
    },
    /** Whether any microphone is open now. */
    isCapturing: (): boolean => holds.size > 0,
    /** Called when the first microphone opens and when the last one closes. */
    subscribeCapture: (listener: () => void) => {
      captureListeners.add(listener);

      return () => {
        captureListeners.delete(listener);
      };
    },
  };
};
