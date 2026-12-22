import type { LeadInPlan } from '@org/audio-mixing';

import type { LeadInPlayback, LeadInRequest } from './lead-in-player';

/**
 * A lead-in with the app in the background (track-lead-in 7.3, the user's
 * choice on 2026-12-21). A hidden page cannot keep the playback context's
 * clock (a locked iPhone interrupts it), but the track's own media element
 * keeps playing. So the element plays the lead-in, rendered as a short file,
 * then goes back to the track at its start point when the file ends.
 *
 * While the file plays, the element's events are kept from the track player,
 * which would otherwise take the file's end for the track's end and move the
 * queue on. Only `playing` reaches it, so the item reads as playing, as it
 * does during any lead-in.
 */

/** A DOM event, as far as keeping it from the track player needs it. */
type ElementEvent = { stopImmediatePropagation: () => void };
type ElementListener = (event: ElementEvent) => void;
type ListenerOptions = { capture: boolean };

export type BackgroundLeadInElement = {
  src: string;
  currentTime: number;
  playbackRate: number;
  play: () => Promise<unknown>;
  addEventListener: (
    type: string,
    listener: ElementListener,
    options: ListenerOptions,
  ) => void;
  removeEventListener: (
    type: string,
    listener: ElementListener,
    options: ListenerOptions,
  ) => void;
};

export type BackgroundLeadInDependencies = {
  getElement: () => BackgroundLeadInElement | null;
  /** The plan as a file's address, rendered or ready; null when it cannot be. */
  fileUrlFor: (plan: LeadInPlan) => Promise<string | null>;
  now?: () => number;
};

/**
 * What the element reports about the file, which the track player must not
 * read as the track's. `playing` is left out on purpose.
 */
export const KEPT_FROM_TRACK_PLAYER = [
  'abort',
  'canplay',
  'canplaythrough',
  'durationchange',
  'emptied',
  'ended',
  'error',
  'loadeddata',
  'loadedmetadata',
  'loadstart',
  'pause',
  'progress',
  'ratechange',
  'seeked',
  'seeking',
  'stalled',
  'suspend',
  'timeupdate',
  'waiting',
] as const;

type KeptEvent = (typeof KEPT_FROM_TRACK_PLAYER)[number];

const CAPTURE: ListenerOptions = { capture: true };

const skipped: LeadInPlayback = {
  outcome: Promise.resolve('skipped'),
  skip: () => undefined,
  cancel: () => undefined,
};

/**
 * Holds the element's events for the lead-in. Capture listeners on the
 * element run before the track player's own listeners, so stopping the event
 * there keeps it from them; the lead-in still hears the ones it waits for.
 */
const holdEvents = (
  element: BackgroundLeadInElement,
  onRateChange: () => void,
) => {
  const waiting = new Map<KeptEvent, () => void>();
  const listeners = KEPT_FROM_TRACK_PLAYER.map((type) => {
    const listener: ElementListener = (event) => {
      event.stopImmediatePropagation();
      const handler = waiting.get(type);

      if (type === 'ratechange') {
        onRateChange();
      }

      if (handler) {
        waiting.delete(type);
        handler();
      }
    };

    element.addEventListener(type, listener, CAPTURE);
    return [type, listener] as const;
  });

  return {
    next: (type: KeptEvent) =>
      new Promise<void>((resolve) => {
        waiting.set(type, resolve);
      }),
    release: () => {
      waiting.clear();
      listeners.forEach(([type, listener]) => {
        element.removeEventListener(type, listener, CAPTURE);
      });
    },
  };
};

export const playLeadInInBackground = async (
  request: LeadInRequest,
  dependencies: BackgroundLeadInDependencies,
): Promise<LeadInPlayback> => {
  const element = dependencies.getElement();
  const trackSrc = element?.src ?? '';

  // Only a track the element holds as a downloaded file can be returned to.
  if (!element || !trackSrc.startsWith('blob:')) {
    return skipped;
  }

  const fileUrl = await dependencies.fileUrlFor(request.plan).catch(() => null);

  // The item may have changed while the file was rendered.
  if (!fileUrl || element.src !== trackSrc) {
    return skipped;
  }

  const now = dependencies.now ?? (() => Date.now());
  let phase: 'lead-in' | 'joining' | 'done' = 'lead-in';
  // The file is rendered at the item's speed, so it plays at 1×, even when
  // the item's shaping is applied while it plays (a queue advance).
  const held = holdEvents(element, () => {
    if (phase === 'lead-in' && element.playbackRate !== 1) {
      element.playbackRate = 1;
    }
  });
  let settle: (outcome: 'joined' | 'cancelled') => void = () => undefined;
  const outcome = new Promise<'joined' | 'cancelled'>((resolve) => {
    settle = resolve;
  });

  // Back to the track at its start point; `play` once it is there.
  const returnToTrack = async (play: boolean) => {
    const loaded = held.next('loadedmetadata');

    element.src = trackSrc;
    await loaded;
    element.currentTime = request.trackOffsetSeconds;
    element.playbackRate = request.rate;
    held.release();

    if (play) {
      await element.play().catch(() => undefined);
    }
  };
  const join = () => {
    if (phase !== 'lead-in') {
      return;
    }

    phase = 'joining';
    void returnToTrack(true).then(() => {
      phase = 'done';
      settle('joined');
    });
  };

  const ended = held.next('ended');

  element.playbackRate = 1;
  element.src = fileUrl;

  try {
    await element.play();
  } catch {
    // The browser would not play the file: leave the track as it was.
    phase = 'done';
    await returnToTrack(false);
    return skipped;
  }

  const startedAtMs = now();

  void ended.then(join);

  return {
    outcome,
    skip: join,
    cancel: () => {
      if (phase !== 'lead-in') {
        return;
      }

      phase = 'done';
      void returnToTrack(false).then(() => {
        settle('cancelled');
      });
    },
    timing: { startedAtMs, entryAtMs: startedAtMs + request.plan.totalMs },
  };
};
