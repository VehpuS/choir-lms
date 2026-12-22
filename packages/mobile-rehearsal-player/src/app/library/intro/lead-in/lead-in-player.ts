import {
  locateLeadInStartPoint,
  type LeadInPlan,
  type LeadInReference,
} from '@org/audio-mixing';
import type { IntroToneVoice } from '@org/audio-library-models';

import type { PlaybackAudioGraph } from '../../playback/audio-graph/playback-audio-graph-core';
import type { SharedPlaybackContext } from '../../playback/audio-graph/playback-audio-graph';
import type { PianoVoice } from '../../piano/piano-voice';
import {
  LEAD_IN_LOOP_MIN_SECONDS,
  runLeadInClosedLoop,
} from './lead-in-closed-loop';
import {
  EARLY_START_SECONDS,
  LOOP_EARLY_START_SECONDS,
  scheduleLeadInJoin,
  shouldSkipLeadIn,
  type LeadInJoinEngine,
  type LeadInJoinTimers,
} from './lead-in-join';
import { scheduleLeadInSound } from './lead-in-sound';
import type { LeadInTap } from './lead-in-tap';

/**
 * Plays one item's lead-in and hands over to the track (track-lead-in 3.1):
 * the sound on the shared playback context, the join for the browser engine,
 * and in Chromium the closed loop when the lead-in is long enough. The track
 * player has already loaded the item, paused, at its start point; this starts
 * it. Everything platform-specific is injected.
 */

/** The first click is scheduled this far ahead, so it is never late. */
export const LEAD_IN_SCHEDULE_AHEAD_SECONDS = 0.1;
/** A context that will not resume this fast is taken as not running. */
const RESUME_TIMEOUT_MS = 300;
const HAVE_ENOUGH_DATA = 4;

export type LeadInMediaElement = {
  currentTime: number;
  playbackRate: number;
  paused: boolean;
  readyState: number;
  src: string;
  /** Empty until the element has played since its last load. */
  played?: { length: number };
  play: () => Promise<unknown>;
  load: () => void;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
};

export type LeadInPlayerDependencies = {
  getGraph: () => PlaybackAudioGraph<SharedPlaybackContext, object> | null;
  getElement: () => LeadInMediaElement | null;
  getEngine: () => LeadInJoinEngine;
  isPageHidden: () => boolean;
  /** A piano voice for the tone, on the playback context. */
  voiceFor: (
    context: SharedPlaybackContext,
    voice: IntroToneVoice,
  ) => PianoVoice;
  createTap: (
    context: SharedPlaybackContext,
    source: unknown,
  ) => Promise<LeadInTap | null>;
  loadReference: (
    context: SharedPlaybackContext,
    src: string,
    startSeconds: number,
  ) => Promise<LeadInReference>;
  /**
   * With the page hidden, plays the lead-in through the track's own element
   * instead (7.3); without it, a hidden page skips the lead-in.
   */
  playInBackground?: (request: LeadInRequest) => Promise<LeadInPlayback>;
  timers?: LeadInJoinTimers;
  /** Wall-clock milliseconds, for the on-screen count. */
  now?: () => number;
};

export type LeadInRequest = {
  plan: LeadInPlan;
  /** The start point, in seconds of the track's audio. */
  trackOffsetSeconds: number;
  /** The item's speed. */
  rate: number;
};

/** `joined`: the track started on the beat; otherwise it was not started. */
export type LeadInOutcome = 'joined' | 'skipped' | 'cancelled';

export type LeadInPlayback = {
  outcome: Promise<LeadInOutcome>;
  /**
   * `Skip`: stops the lead-in and starts the track from its start point now.
   * Does nothing once the track has come in.
   */
  skip: () => void;
  /** Stops the lead-in and leaves the track where it is (item changed). */
  cancel: () => void;
  /**
   * When the lead-in starts and when the music comes in, in wall-clock ms.
   * Absent when the lead-in was skipped before it started.
   */
  timing?: { startedAtMs: number; entryAtMs: number };
};

const defaultTimers: LeadInJoinTimers = {
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

const skipped: LeadInPlayback = {
  outcome: Promise.resolve('skipped'),
  skip: () => undefined,
  cancel: () => undefined,
};

const once = (element: LeadInMediaElement, type: string) =>
  new Promise<void>((resolve) => {
    const listener = () => {
      element.removeEventListener(type, listener);
      resolve();
    };

    element.addEventListener(type, listener);
  });

/**
 * WebKit started on time only from a fresh load (spike finding 9). A freshly
 * loaded item has not played yet, so it is only reloaded once it has.
 */
const makeFresh = async (element: LeadInMediaElement) => {
  if ((element.played?.length ?? 0) > 0) {
    const ready = once(element, 'canplaythrough');

    element.src = `${element.src}`;
    element.load();
    await ready;

    return;
  }

  if (element.readyState < HAVE_ENOUGH_DATA) {
    await once(element, 'canplaythrough');
  }
};

const resumeIfSuspended = async (context: SharedPlaybackContext) => {
  if (context.state !== 'suspended') {
    return;
  }

  await Promise.race([
    context.resume().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, RESUME_TIMEOUT_MS)),
  ]);
};

export const createLeadInPlayer = (dependencies: LeadInPlayerDependencies) => {
  const timers = dependencies.timers ?? defaultTimers;
  const now = dependencies.now ?? (() => Date.now());
  const wait = (seconds: number) =>
    new Promise<void>((resolve) => {
      timers.setTimeout(resolve, seconds * 1_000);
    });

  const play = async (request: LeadInRequest): Promise<LeadInPlayback> => {
    if (dependencies.isPageHidden() && dependencies.playInBackground) {
      return dependencies.playInBackground(request);
    }

    const graph = dependencies.getGraph();
    const element = dependencies.getElement();

    if (!graph || !element) {
      return skipped;
    }

    const context = graph.getContext();

    await resumeIfSuspended(context);

    if (
      shouldSkipLeadIn({
        pageHidden: dependencies.isPageHidden(),
        contextState: context.state,
      })
    ) {
      return skipped;
    }

    const { plan, rate, trackOffsetSeconds } = request;
    const engine = dependencies.getEngine();
    const route = engine === 'chromium' ? graph.routeElement(element) : null;
    const sound = scheduleLeadInSound({
      context,
      plan,
      startAt: context.currentTime + LEAD_IN_SCHEDULE_AHEAD_SECONDS,
      destination: context.destination,
      voiceFor: (voice) => dependencies.voiceFor(context, voice),
    });
    // When the track itself starts: the music's entry, or earlier in a punch,
    // whose pre-roll plays its own audio under the count (5.1).
    const trackAt = sound.startAt + plan.trackStartMs / 1_000;
    const nowMs = now();
    const contextNow = context.currentTime;
    const timing = {
      startedAtMs: nowMs + (sound.startAt - contextNow) * 1_000,
      entryAtMs: nowMs + (sound.entryAt - contextNow) * 1_000,
    };
    const useLoop =
      route !== null &&
      trackAt - context.currentTime >=
        LEAD_IN_LOOP_MIN_SECONDS + LEAD_IN_SCHEDULE_AHEAD_SECONDS;
    // Started now so they are ready when the element starts, 1.5 s early.
    const tap = useLoop
      ? dependencies.createTap(context, route.source).catch(() => null)
      : Promise.resolve(null);
    const reference = useLoop
      ? dependencies
          .loadReference(context, element.src, trackOffsetSeconds)
          .catch(() => null)
      : Promise.resolve(null);
    let referenceReady: LeadInReference | null = null;
    let tapReady: LeadInTap | null = null;

    void reference.then((value) => {
      referenceReady = value;
    });
    void tap.then((value) => {
      tapReady = value;
    });

    const join = scheduleLeadInJoin({
      engine,
      clock: context,
      gate: route ? (route.output.gain as never) : null,
      entryAt: trackAt,
      trackOffsetSeconds,
      rate,
      earlyStartSeconds: useLoop
        ? LOOP_EARLY_START_SECONDS
        : EARLY_START_SECONDS,
      timers,
      element: {
        seek: (seconds) => {
          element.currentTime = seconds;
        },
        play: () => element.play(),
        reload: () => makeFresh(element),
      },
    });
    let state: 'counting' | 'joined' | 'stopped' = 'counting';
    let settle: (outcome: LeadInOutcome) => void = () => undefined;
    const outcome = new Promise<LeadInOutcome>((resolve) => {
      settle = resolve;
    });
    const cleanUp = () => {
      void tap.then((value) => value?.dispose());
    };

    // The sound frees its nodes once its last tone has faded.
    timers.setTimeout(
      () => {
        sound.stop();
      },
      (sound.endAt - context.currentTime) * 1_000 + 100,
    );

    void join.started.then(async (start) => {
      if (!start || state !== 'counting') {
        return;
      }

      if (useLoop && tapReady && referenceReady) {
        const matchAgainst = referenceReady;
        const tapNode = tapReady;

        await runLeadInClosedLoop({
          clock: context,
          sampleRate: context.sampleRate,
          entryAt: trackAt,
          start,
          trackOffsetSeconds,
          rate,
          setRate: (value) => {
            element.playbackRate = value;
          },
          capture: () => tapNode.capture(),
          locate: (captured, expectedSeconds) =>
            locateLeadInStartPoint(matchAgainst, captured, {
              expectedSeconds,
              startSeconds: trackOffsetSeconds,
              rate,
            }),
          wait,
          isCancelled: () => state !== 'counting',
        });
        // The item's speed, whatever the loop left it at.
        element.playbackRate = rate;
      }

      // The element starts ahead of the track (0.3 s, or 1.5 s with the
      // closed loop, which can end early or not run at all on a busy device).
      // The count, and `Skip`, last until the track itself starts.
      const untilTrack = trackAt - context.currentTime;

      if (state === 'counting' && untilTrack > 0) {
        await wait(untilTrack);
      }

      if (state === 'counting') {
        state = 'joined';
        cleanUp();
        settle('joined');
      }
    });

    const stop = () => {
      if (state !== 'counting') {
        return false;
      }

      state = 'stopped';
      join.cancel();
      sound.stop();
      element.playbackRate = rate;
      cleanUp();
      settle('cancelled');

      return true;
    };

    return {
      outcome,
      timing,
      cancel: () => {
        stop();
      },
      skip: () => {
        if (!stop()) {
          return;
        }

        // An early start may already be playing ahead of the start point.
        element.currentTime = trackOffsetSeconds;

        if (element.paused) {
          void element.play();
        }
      },
    };
  };

  return { play };
};
