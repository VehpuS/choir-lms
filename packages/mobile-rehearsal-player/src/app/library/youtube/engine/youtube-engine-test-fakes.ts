import {
  YOUTUBE_PLAYER_STATE,
  type YouTubeEngineTimers,
  type YouTubePlayerApi,
} from './youtube-engine';

/** A stand-in for `YT.Player` that records calls and moves only when told. */
export const createFakeYouTubePlayer = (durationSeconds = 120) => {
  const calls: string[] = [];
  let time = 0;
  let playerState: number = YOUTUBE_PLAYER_STATE.cued;
  let rate = 1;

  const player: YouTubePlayerApi = {
    playVideo: () => calls.push('play'),
    pauseVideo: () => calls.push('pause'),
    seekTo: (seconds) => {
      calls.push(`seek ${seconds}`);
      time = seconds;
    },
    getCurrentTime: () => time,
    getDuration: () => durationSeconds,
    getPlayerState: () => playerState,
    setVolume: (volume) => calls.push(`volume ${volume}`),
    setPlaybackRate: (next) => {
      calls.push(`rate ${next}`);
      rate = next;
    },
    getPlaybackRate: () => rate,
    getAvailablePlaybackRates: () => [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
    cueVideoById: (videoId) => {
      calls.push(`cue ${videoId}`);
      time = 0;
      playerState = YOUTUBE_PLAYER_STATE.cued;
    },
    destroy: () => calls.push('destroy'),
  };

  return {
    player,
    calls,
    setTime: (seconds: number) => {
      time = seconds;
    },
    setPlayerState: (next: number) => {
      playerState = next;
    },
  };
};

/** Timers that run only when the test advances them. */
export const createManualTimers = () => {
  let now = 0;
  let nextId = 0;
  const pending = new Map<
    number,
    { at: number; callback: () => void; every?: number }
  >();

  const timers: YouTubeEngineTimers = {
    setInterval: (callback, ms) => {
      nextId += 1;
      pending.set(nextId, { at: now + ms, callback, every: ms });

      return nextId;
    },
    clearInterval: (handle) => pending.delete(handle as number),
    setTimeout: (callback, ms) => {
      nextId += 1;
      pending.set(nextId, { at: now + ms, callback });

      return nextId;
    },
    clearTimeout: (handle) => pending.delete(handle as number),
  };

  const advance = (ms: number) => {
    const end = now + ms;

    for (;;) {
      const due = [...pending.entries()]
        .filter(([, timer]) => timer.at <= end)
        .sort(([, a], [, b]) => a.at - b.at)[0];

      if (!due) {
        break;
      }

      const [id, timer] = due;

      now = timer.at;

      if (timer.every) {
        timer.at += timer.every;
      } else {
        pending.delete(id);
      }

      timer.callback();
    }

    now = end;
  };

  return { timers, advance, pendingCount: () => pending.size };
};
