import { describeOpenMicrophone } from '../../pitch/pcm-source';
import { webAudioSession } from '../../../components/audio-session/web-audio-session';
import { logDebug } from '../../../components/debug-log/debug-log-instance';
import {
  registerDebugLogClock,
  registerDebugLogHeader,
  registerDebugLogSampler,
} from '../../../components/debug-log/debug-log-header';
import { getActiveEngineKind } from '../../composite/playback/active-composite';
import { peekCompositeAudioContext } from '../../composite/engine/create-web-composite-engine';
import { getListeningFallbackStore } from './listening-fallback-state';
import { getListeningRuleState } from './listening-rule-state';

/**
 * What the debug log says about audio (in-app-debug-log tasks 4.4): a sample of
 * the state that decides whether a Bluetooth headset sounds thin, the media
 * element's events, and a header with the devices the browser lists.
 */

type ElementLike = {
  paused: boolean;
  ended: boolean;
  currentTime: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
  readyState: number;
  networkState: number;
  error?: { code?: number } | null;
  addEventListener: (type: string, listener: () => void) => void;
};

type AudioScope = {
  navigator?: {
    audioSession?: { type?: string; state?: string };
    mediaSession?: { playbackState?: string };
    mediaDevices?: {
      enumerateDevices?: () => Promise<Array<{ kind: string; label: string }>>;
    };
  };
  rntp?: { getMediaElement?: () => ElementLike | null };
};

const scope = () => globalThis as unknown as AudioScope;
const TENTH = 10;

/** The element events that show a stall, a seek, an end or a failure. */
export const WATCHED_ELEMENT_EVENTS = [
  'play',
  'playing',
  'pause',
  'waiting',
  'stalled',
  'ended',
  'error',
  'ratechange',
  'seeked',
  'emptied',
  'loadedmetadata',
  'suspend',
] as const;

const describeElement = (element: ElementLike) => ({
  paused: element.paused,
  ended: element.ended,
  rate: element.playbackRate,
  volume: element.volume,
  muted: element.muted,
  readyState: element.readyState,
  networkState: element.networkState,
  error: element.error?.code ?? null,
});

const watchedElements = new WeakSet<object>();

/** Logs the element's events; once for each element, however often it is seen. */
export const watchMediaElement = (element: ElementLike): void => {
  if (watchedElements.has(element)) {
    return;
  }

  watchedElements.add(element);

  for (const type of WATCHED_ELEMENT_EVENTS) {
    element.addEventListener(type, () =>
      logDebug('element', type, {
        at: Math.round(element.currentTime * TENTH) / TENTH,
        ...describeElement(element),
      }),
    );
  }
};

/** The audio state that can change what a person hears, without anything that changes every second. */
export const readAudioState = () => {
  const { navigator, rntp } = scope();
  const element = rntp?.getMediaElement?.() ?? null;
  const context = peekCompositeAudioContext() as {
    state: string;
    sampleRate: number;
    outputLatency?: number;
    baseLatency?: number;
  } | null;

  if (element) {
    watchMediaElement(element);
  }

  return {
    sessionType: navigator?.audioSession?.type ?? null,
    sessionState: navigator?.audioSession?.state ?? null,
    isCapturing: webAudioSession.isCapturing(),
    microphone: describeOpenMicrophone(),
    player: getActiveEngineKind() ?? 'media-element',
    rule: getListeningRuleState(),
    fallback: getListeningFallbackStore().get()?.reason ?? null,
    engineContext: context
      ? {
          state: context.state,
          sampleRate: context.sampleRate,
          outputLatency: context.outputLatency ?? null,
          baseLatency: context.baseLatency ?? null,
        }
      : null,
    mediaSession: navigator?.mediaSession?.playbackState ?? null,
    element: element ? describeElement(element) : null,
  };
};

/** Registers the audio sample and header with the debug log; returns the undo. */
/**
 * The engine context's clock against the wall clock. Read every few seconds,
 * the context's time should advance as fast as the wall clock's: a context
 * that falls behind has dropped audio (an underrun, or the system stalled it).
 */
export const readEngineClock = () => {
  const context = peekCompositeAudioContext() as {
    state: string;
    currentTime: number;
    getOutputTimestamp?: () => {
      contextTime?: number;
      performanceTime?: number;
    };
  } | null;

  if (!context || context.state !== 'running') {
    return null;
  }

  const stamp = context.getOutputTimestamp?.();

  return {
    contextMs: Math.round(context.currentTime * 1000),
    outputContextMs:
      stamp?.contextTime === undefined
        ? null
        : Math.round(stamp.contextTime * 1000),
    outputPerformanceMs:
      stamp?.performanceTime === undefined
        ? null
        : Math.round(stamp.performanceTime),
    wallMs: Math.round(globalThis.performance?.now?.() ?? Date.now()),
  };
};

export const registerAudioDebugLog = (): (() => void) => {
  const removers = [
    registerDebugLogSampler('audio', readAudioState),
    registerDebugLogClock('engine', readEngineClock),
    registerDebugLogHeader('audio', async () => ({
      ...readAudioState(),
      devices:
        (await scope().navigator?.mediaDevices?.enumerateDevices?.())?.map(
          ({ kind, label }) => ({ kind, label }),
        ) ?? [],
    })),
  ];

  return () => removers.forEach((remove) => remove());
};
