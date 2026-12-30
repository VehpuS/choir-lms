import type {
  CompositeEngine,
  CompositeEngineState,
  EngineLoop,
} from '../../composite/engine/composite-engine';

/**
 * A YouTube video as the active engine (external-music-sources Decision 5).
 * YouTube's own player plays it, in its iframe, so the transport, speed,
 * volume and loops go through the IFrame API and nothing touches the audio:
 * no stems, no pitch shift, no analysis. The player wrapper treats it like any
 * other stand-in engine.
 */

/** The IFrame API player states this engine reads. */
export const YOUTUBE_PLAYER_STATE = {
  unstarted: -1,
  ended: 0,
  playing: 1,
  paused: 2,
  buffering: 3,
  cued: 5,
} as const;

/** The slice of the IFrame API's `YT.Player` the engine calls. */
export type YouTubePlayerApi = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates: () => number[];
  /** Loads a video into the same player without requesting it yet. */
  cueVideoById: (videoId: string) => void;
  destroy: () => void;
};

/** Why a video stopped short of playing, shown with the player. */
export type YouTubeEngineIssue =
  | { kind: 'tap-to-play' }
  | { kind: 'unavailable'; errorCode: number };

export type YouTubeEngine = CompositeEngine & {
  readonly videoId: string;
  getIssue: () => YouTubeEngineIssue | null;
  /** Called with each `onStateChange` the player sends. */
  handlePlayerState: (playerState: number) => void;
  /** Called with each `onError` the player sends. */
  handlePlayerError: (errorCode: number) => void;
  /** The player is on screen again: a play asked for while hidden starts now. */
  handlePlayerShown: () => void;
  /** Pauses while the player is out of view; a playing video carries on when shown. */
  pauseUntilShown: () => void;
  /**
   * Called with each `onPlaybackRateChange` the player sends: YouTube offers
   * set speeds only and applies one later, so the rate it plays is read here.
   */
  handlePlaybackRateChange: (rate: number) => void;
  /**
   * Called with the player's `onAutoplayBlocked`: the browser held back a
   * play that no tap started, so the notice shows at once.
   */
  handleAutoplayBlocked: () => void;
};

export type YouTubeEngineTimers = {
  setInterval: (callback: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

export type YouTubeEngineOptions = {
  player: YouTubePlayerApi;
  videoId: string;
  /** The saved length, used until the player knows the video's own. */
  durationMs?: number;
  timers?: YouTubeEngineTimers;
  /**
   * Whether the player can be seen. A play asked for while it cannot waits
   * for `handlePlayerShown`: the app never plays a video nobody can see.
   */
  isPlayerShown?: () => boolean;
  /** A play waits for the player to be shown, so it is time to show it. */
  onPlayWaitsForPlayer?: () => void;
  /**
   * What disposing does with the player. The session's one player is kept
   * for the next video (youtube-track-type design 3), so its loader passes a
   * release that only stops it; without one the player is destroyed.
   */
  releasePlayer?: () => void;
};

/** How often a loop's end is checked while the video plays. */
export const YOUTUBE_LOOP_POLL_MS = 250;
/** How long a play call waits to start before the player asks for a tap. */
export const YOUTUBE_AUTOPLAY_WAIT_MS = 1500;
/** A loop wraps this close to its end, so a poll never lands past it. */
const LOOP_END_LEAD_MS = YOUTUBE_LOOP_POLL_MS / 2;
const MS_PER_SECOND = 1000;
const MAX_PLAYER_VOLUME = 100;
const DEFAULT_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

const defaultTimers: YouTubeEngineTimers = {
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) =>
    globalThis.clearInterval(handle as ReturnType<typeof setInterval>),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) =>
    globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** The rate YouTube offers that is nearest the one asked for. */
export const snapYouTubeRate = (
  rate: number,
  available: readonly number[],
): number => {
  const rates = available.length > 0 ? available : DEFAULT_RATES;

  return rates.reduce((best, candidate) =>
    Math.abs(candidate - rate) < Math.abs(best - rate) ? candidate : best,
  );
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const createYouTubeEngine = (
  options: YouTubeEngineOptions,
): YouTubeEngine => {
  const { player, videoId } = options;
  const timers = options.timers ?? defaultTimers;
  const listeners = new Set<() => void>();
  let state: CompositeEngineState = 'paused';
  let volume = 1;
  let loop: EngineLoop | null = null;
  let issue: YouTubeEngineIssue | null = null;
  let wantsToPlay = false;
  let playsWhenShown = false;
  let disposed = false;
  let poll: unknown = null;
  let autoplayCheck: unknown = null;
  // The rate YouTube plays: the snapped rate once asked for, then whatever the
  // player reports it changed to. Null until either happens.
  let acceptedRate: number | null = null;

  const notify = () => listeners.forEach((listener) => listener());

  const getDurationMs = () => {
    const seconds = player.getDuration();

    return seconds > 0 ? seconds * MS_PER_SECOND : (options.durationMs ?? 0);
  };

  const getPositionMs = () =>
    Math.max(0, player.getCurrentTime()) * MS_PER_SECOND;

  const setIssue = (next: YouTubeEngineIssue | null) => {
    if (issue?.kind === next?.kind) {
      return;
    }

    issue = next;
    notify();
  };

  const setState = (next: CompositeEngineState) => {
    if (state === next) {
      return;
    }

    state = next;
    notify();
  };

  const stopAutoplayCheck = () => {
    if (autoplayCheck !== null) {
      timers.clearTimeout(autoplayCheck);
      autoplayCheck = null;
    }
  };

  const stopPolling = () => {
    if (poll !== null) {
      timers.clearInterval(poll);
      poll = null;
    }
  };

  const wrapLoop = () => {
    if (loop && getPositionMs() >= loop.endMs - LOOP_END_LEAD_MS) {
      player.seekTo(loop.startMs / MS_PER_SECOND, true);
      notify();
    }
  };

  const startPolling = () => {
    if (poll === null && loop) {
      poll = timers.setInterval(wrapLoop, YOUTUBE_LOOP_POLL_MS);
    }
  };

  const play = () => {
    if (disposed || issue?.kind === 'unavailable') {
      return;
    }

    if (options.isPlayerShown && !options.isPlayerShown()) {
      playsWhenShown = true;
      options.onPlayWaitsForPlayer?.();

      return;
    }

    playsWhenShown = false;
    wantsToPlay = true;
    player.playVideo();
    stopAutoplayCheck();
    // A browser that blocks playing without a tap leaves the video unstarted.
    autoplayCheck = timers.setTimeout(() => {
      autoplayCheck = null;

      const playerState = player.getPlayerState();

      if (
        wantsToPlay &&
        playerState !== YOUTUBE_PLAYER_STATE.playing &&
        playerState !== YOUTUBE_PLAYER_STATE.buffering
      ) {
        setIssue({ kind: 'tap-to-play' });
      }
    }, YOUTUBE_AUTOPLAY_WAIT_MS);
  };

  const pause = () => {
    if (disposed) {
      return;
    }

    wantsToPlay = false;
    playsWhenShown = false;
    stopAutoplayCheck();
    stopPolling();
    player.pauseVideo();
    setState('paused');
  };

  const handlePlayerState = (playerState: number) => {
    if (disposed) {
      return;
    }

    switch (playerState) {
      case YOUTUBE_PLAYER_STATE.playing:
        wantsToPlay = true;
        stopAutoplayCheck();
        setIssue(null);
        startPolling();
        setState('playing');

        return;
      case YOUTUBE_PLAYER_STATE.buffering:
        // Buffering mid-play is still playing to the listener.
        return;
      case YOUTUBE_PLAYER_STATE.ended:
        if (loop) {
          player.seekTo(loop.startMs / MS_PER_SECOND, true);
          player.playVideo();

          return;
        }

        wantsToPlay = false;
        stopPolling();
        setState('ended');

        return;
      default:
        // Paused from YouTube's own controls, unstarted or cued.
        if (playerState === YOUTUBE_PLAYER_STATE.paused) {
          wantsToPlay = false;
        }

        stopPolling();
        setState('paused');
    }
  };

  const handlePlayerError = (errorCode: number) => {
    if (disposed) {
      return;
    }

    wantsToPlay = false;
    stopAutoplayCheck();
    stopPolling();
    setIssue({ kind: 'unavailable', errorCode });
    setState('paused');
  };

  return {
    videoId,
    get durationMs() {
      return getDurationMs();
    },
    // YouTube keeps the pitch when the speed changes; it cannot shift it.
    canCompensatePitch: true,
    getState: () => state,
    getPositionMs,
    getRate: () => acceptedRate ?? (player.getPlaybackRate() || 1),
    getVolume: () => volume,
    getIssue: () => issue,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    play,
    pause,
    seek: (positionMs) => {
      if (disposed) {
        return;
      }

      const clamped = clamp(positionMs, 0, getDurationMs() || positionMs);

      player.seekTo(clamped / MS_PER_SECOND, true);

      if (state === 'ended') {
        setState('paused');
      } else {
        notify();
      }
    },
    setLoop: (next) => {
      loop = next && next.endMs > next.startMs ? { ...next } : null;

      if (!loop) {
        stopPolling();
      } else if (state === 'playing') {
        startPolling();
      }
    },
    getLoop: () => (loop ? { ...loop } : null),
    // One recording: there are no stems to mix.
    setStemGains: () => undefined,
    setRate: (rate) => {
      if (!disposed) {
        acceptedRate = snapYouTubeRate(
          rate,
          player.getAvailablePlaybackRates(),
        );
        player.setPlaybackRate(acceptedRate);
        notify();
      }
    },
    // YouTube's player cannot shift the pitch; the pitch control is hidden.
    setPitchSemitones: () => undefined,
    setVolume: (next) => {
      volume = clamp(next, 0, 1);

      if (!disposed) {
        player.setVolume(Math.round(volume * MAX_PLAYER_VOLUME));
      }
    },
    handlePlayerState,
    handlePlayerError,
    handleAutoplayBlocked: () => {
      if (disposed || !wantsToPlay) {
        return;
      }

      stopAutoplayCheck();
      setIssue({ kind: 'tap-to-play' });
    },
    handlePlaybackRateChange: (rate) => {
      if (disposed || !(rate > 0) || rate === acceptedRate) {
        return;
      }

      acceptedRate = rate;
      notify();
    },
    handlePlayerShown: () => {
      if (playsWhenShown) {
        play();
      }
    },
    pauseUntilShown: () => {
      const wasPlaying = wantsToPlay || playsWhenShown || state === 'playing';

      pause();
      playsWhenShown = wasPlaying && !disposed;
    },
    dispose: () => {
      if (disposed) {
        return;
      }

      disposed = true;
      stopAutoplayCheck();
      stopPolling();
      listeners.clear();

      if (options.releasePlayer) {
        options.releasePlayer();
      } else {
        player.destroy();
      }
    },
  };
};
