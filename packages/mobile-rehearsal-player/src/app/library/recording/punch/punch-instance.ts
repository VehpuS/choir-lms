import type { ItemIntro } from '@org/audio-library-models';
import {
  IDLE_PUNCH,
  createPunchController,
  type LeadInPlan,
  type PunchController,
  type PunchRange,
  type PunchState,
} from '@org/audio-mixing';
import { useSyncExternalStore } from 'react';

import {
  type ActiveLeadIn,
  cancelActiveLeadIn,
  claimLeadInStart,
  getActiveLeadIn,
  subscribeActiveLeadIn,
} from '../../intro/lead-in/active-lead-in';
import { getLeadInPlayer } from '../../intro/lead-in/lead-in-player-instance';
import { playLeadInPlan } from '../../intro/lead-in/play-lead-in-plan';
import {
  getPlaybackShapingEngine,
  getPlaybackShapingSession,
} from '../../playback/shaping';
import { getSavedTrackPlayer } from '../../playback/utils/saved-track-player-interop';
import type { RecordingStopReason } from '../recorder-types';
import { getRecordingTransport } from '../recording-transport';
import { punchLeadInFor, withLeadInStart } from './punch-lead-in';
import { createPunchRecorder } from './punch-recorder';

const MS_PER_SECOND = 1000;
const listeners = new Set<() => void>();
let controller: PunchController | null = null;
let unsubscribe: (() => void) | null = null;
let sheetOpen = false;
/** The track's intro, for the armed punch's count-in and starting note. */
let punchIntro: ItemIntro | undefined;
/** The punch's own lead-in, so a disarm stops it and no other. */
let punchLeadIn: ActiveLeadIn | 'starting' | null = null;

const publish = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const FINISHED_PHASES: ReadonlySet<PunchState['phase']> = new Set([
  'stopped-at-out',
  'disarmed',
  'stopped-early',
]);

export const getPunchState = (): PunchState =>
  controller?.getState() ?? IDLE_PUNCH;

const getPunchPhase = () => getPunchState().phase;

const release = () => {
  unsubscribe?.();
  controller?.dispose();
  unsubscribe = null;
  controller = null;
  publish();
};

const currentRate = () => {
  const { speed } = getPlaybackShapingEngine().getState();

  return speed.kind === 'multiplier' ? speed.multiplier : 1;
};

/** What a punch range does to the recording session. */
export type PunchTake = {
  start: () => void;
  stop: (reason: RecordingStopReason) => void;
};

/**
 * Arms a punch range against the playing track; `take` starts and stops the
 * recording at its points. `intro` is the track's, for a count-in (5.1).
 */
export const armPunch = (
  range: PunchRange,
  take: PunchTake,
  intro?: ItemIntro,
): boolean => {
  const transport = getRecordingTransport();

  if (!transport) {
    return false;
  }

  release();
  punchIntro = intro;

  const player = getSavedTrackPlayer();

  controller = createPunchController({
    getRate: currentRate,
    playback: {
      pause: () => void Promise.resolve(player.pause()).catch(() => undefined),
      play: () => void Promise.resolve(player.play()).catch(() => undefined),
      seek: (ms) =>
        void Promise.resolve(player.seekTo(ms / MS_PER_SECOND)).catch(
          () => undefined,
        ),
    },
    recorder: createPunchRecorder({
      getPhase: getPunchPhase,
      start: take.start,
      stop: take.stop,
    }),
    transport,
  });
  unsubscribe = controller.subscribe(() => {
    if (controller && FINISHED_PHASES.has(controller.getState().phase)) {
      release();

      return;
    }

    publish();
  });
  controller.arm(withLeadInStart(range, intro));

  return true;
};

/** Starts the track at the lead-in's start point and hands it the count. */
const startPunchLeadIn = async (plan: LeadInPlan, rate: number) => {
  const claim = claimLeadInStart();
  const player = getSavedTrackPlayer();
  const startSeconds = plan.trackOffsetMs / MS_PER_SECOND;

  punchLeadIn = 'starting';

  try {
    await player.seekTo(startSeconds);
    const started = await playLeadInPlan({
      plan,
      startSeconds,
      rate,
      player,
      claim,
      getLeadInPlayer,
    });

    if (punchLeadIn === 'starting') {
      punchLeadIn = started.kind === 'lead-in' ? getActiveLeadIn() : null;
    }
  } catch {
    // The punch stays armed; Play starts it again.
    punchLeadIn = null;
  }
};

/** True while the lead-in playing now, or still starting, is the punch's own. */
const isPunchLeadIn = () =>
  punchLeadIn === 'starting' ||
  (punchLeadIn !== null && punchLeadIn === getActiveLeadIn());

/** `Play`: the pre-roll, with its count-in or starting note when it has one. */
export const playPunchFromPreRoll = () => {
  const range = controller?.getState().range;
  const shaping = getPlaybackShapingSession().getState().effective;
  const leadIn = range ? punchLeadInFor(range, punchIntro, shaping) : null;

  if (!leadIn) {
    controller?.playFromPreRoll();
    return;
  }

  void startPunchLeadIn(leadIn.plan, shaping.speedMultiplier);
};

/** `Disarm`, at any time; the punch's own count-in stops too. */
export const disarmPunch = () => {
  if (isPunchLeadIn()) {
    cancelActiveLeadIn();
  }

  punchLeadIn = null;
  controller?.stop();
  release();
};

/** True while the armed punch's count-in plays before the track does. */
export const usePunchCountingIn = (): boolean =>
  useSyncExternalStore(
    subscribeActiveLeadIn,
    () => getActiveLeadIn() !== null && isPunchLeadIn(),
    () => false,
  );

export const usePunchState = (): PunchState =>
  useSyncExternalStore(subscribe, getPunchState, () => IDLE_PUNCH);

export const openPunchSheet = () => {
  sheetOpen = true;
  publish();
};

export const closePunchSheet = () => {
  sheetOpen = false;
  publish();
};

export const usePunchSheetOpen = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => sheetOpen,
    () => false,
  );
