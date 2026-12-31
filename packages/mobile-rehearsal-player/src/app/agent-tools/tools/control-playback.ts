import {
  clampSpeedMultiplier,
  MAX_PITCH_SEMITONES,
  MAX_SPEED_MULTIPLIER,
  MIN_PITCH_SEMITONES,
  MIN_SPEED_MULTIPLIER,
} from '@org/audio-library-models';

import { resolvePlaylistPlaybackAdvance } from '../../library/playlists/utils/saved-playlist-playback-view-model';
import { AgentToolError, readChoice, type AgentTool } from './agent-tool';
import type { AgentPlayback, AgentToolContext } from './agent-tool-context';
import { describePlayback } from './get-playback';
import { toSeconds } from './library-items';
import { isPlaying, startPlayback } from './start-playback';
import { waitUntil } from './wait-until';

const ACTIONS = [
  'play',
  'pause',
  'next',
  'previous',
  'seek',
  'set_speed',
  'set_pitch',
] as const;
type Action = (typeof ACTIONS)[number];

const MS_PER_SECOND = 1000;
const CHANGE_TIMEOUT_MS = 2000;
/** Playback moves on, and its position is read twice a second. */
const SEEK_TOLERANCE_SECONDS = 1.5;

/** What `value` is for the actions that take one. */
const VALUE_RANGES: Partial<
  Record<Action, { isWhole?: boolean; max: number; min: number; what: string }>
> = {
  seek: {
    max: Infinity,
    min: 0,
    what: "seconds from the item's own start",
  },
  set_speed: {
    max: MAX_SPEED_MULTIPLIER,
    min: MIN_SPEED_MULTIPLIER,
    what: `a speed from ${MIN_SPEED_MULTIPLIER} to ${MAX_SPEED_MULTIPLIER}, where 1 is the original`,
  },
  set_pitch: {
    isWhole: true,
    max: MAX_PITCH_SEMITONES,
    min: MIN_PITCH_SEMITONES,
    what: `whole semitones from ${MIN_PITCH_SEMITONES} to ${MAX_PITCH_SEMITONES}, where 0 is the original`,
  },
};

const readValue = (input: Record<string, unknown>, action: Action) => {
  const range = VALUE_RANGES[action];
  const { value } = input;

  if (!range) {
    if (value !== undefined && value !== null) {
      throw new AgentToolError(`"${action}" takes no "value".`);
    }

    return 0;
  }

  if (
    typeof value !== 'number' ||
    !(value >= range.min && value <= range.max && value < Infinity) ||
    (range.isWhole && !Number.isInteger(value))
  ) {
    throw new AgentToolError(`For "${action}", "value" must be ${range.what}.`);
  }

  return value;
};

type Run = (
  options: {
    playback: AgentPlayback;
    readContext: () => AgentToolContext;
    value: number;
  } & { active: NonNullable<AgentPlayback['activePlayableItem']> },
) => Promise<unknown>;

const checkCanShape = ({ shaping }: AgentPlayback) => {
  if (shaping.lockedReason) {
    throw new AgentToolError(shaping.lockedReason);
  }
};

const RUN: Record<Action, Run> = {
  play: async ({ active, playback, readContext }) =>
    isPlaying(playback)
      ? undefined
      : startPlayback({
          isWanted: ({ activePlayableItem }) =>
            activePlayableItem?.id === active.id,
          readContext,
          start: playback.toggleActivePlayback,
        }),
  pause: async ({ playback, readContext }) => {
    if (playback.isPreparing) {
      throw new AgentToolError(
        'The item is still loading. Try again in a moment.',
      );
    }

    await playback.pauseActivePlayback();
    await waitUntil(
      () => !isPlaying(readContext().playback),
      CHANGE_TIMEOUT_MS,
    );
  },
  next: async ({ playback, readContext }) => {
    const session = playback.activePlaylistSession;

    if (!session || !resolvePlaylistPlaybackAdvance(session).nextPlayableItem) {
      throw new AgentToolError('Nothing comes next in the queue.');
    }

    return startPlayback({
      isWanted: ({ activePlaylistSession }) =>
        activePlaylistSession !== session,
      readContext,
      start: playback.skipToNextItem,
    });
  },
  previous: async ({ playback, readContext }) => {
    const session = playback.activePlaylistSession;

    return startPlayback({
      // Without a queue this goes back to the start of the item.
      isWanted: ({ activePlaylistSession }) =>
        !session || activePlaylistSession !== session,
      readContext,
      start: playback.skipToPreviousItem,
    });
  },
  seek: async ({ active, playback, readContext, value }) => {
    const { endMs, startMs } = active.range;
    const lastMs = endMs ?? active.source.durationMs;

    if (lastMs !== undefined && value * MS_PER_SECOND > lastMs - startMs) {
      throw new AgentToolError(
        `The item is only ${toSeconds(lastMs - startMs)} seconds long.`,
      );
    }

    const targetSeconds = startMs / MS_PER_SECOND + value;

    await playback.seekActivePlaybackToPosition(targetSeconds);
    await waitUntil(
      () =>
        Math.abs(readContext().playback.progress.position - targetSeconds) <
        SEEK_TOLERANCE_SECONDS,
      CHANGE_TIMEOUT_MS,
    );
  },
  set_speed: async ({ playback, readContext, value }) => {
    checkCanShape(playback);
    playback.shaping.onSetSpeedMultiplier(value);
    await waitUntil(
      () =>
        readContext().playback.shaping.effective.speedMultiplier ===
        clampSpeedMultiplier(value),
      CHANGE_TIMEOUT_MS,
    );
  },
  set_pitch: async ({ playback, readContext, value }) => {
    checkCanShape(playback);

    if (!playback.shaping.canShapePitch) {
      throw new AgentToolError(
        playback.shaping.pitchUnavailableReason ??
          'The pitch cannot be changed here.',
      );
    }

    playback.shaping.onSetPitchSemitones(value);
    await waitUntil(
      () => readContext().playback.shaping.effective.pitchSemitones === value,
      CHANGE_TIMEOUT_MS,
    );
  },
};

export const controlPlaybackTool: AgentTool = {
  name: 'control_playback',
  description:
    'Controls what Choir LMS has loaded: play, pause, next, previous, move to a time, or change the speed or the pitch. Speed never changes the pitch, and pitch never changes the speed.',
  inputSchema: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: [...ACTIONS] },
      value: {
        type: 'number',
        description: Object.entries(VALUE_RANGES)
          .map(([action, { what }]) => `For ${action}: ${what}.`)
          .join(' '),
      },
    },
    required: ['action'],
  },
  permission: 'look',
  readOnly: false,
  prepare: (input) => {
    const action = readChoice(input, 'action', ACTIONS);

    if (!action) {
      throw new AgentToolError(
        `"action" is required, one of: ${ACTIONS.join(', ')}.`,
      );
    }

    const value = readValue(input, action);

    return async ({ playback }, readContext) => {
      const active = playback.activePlayableItem;

      if (!active) {
        throw new AgentToolError('Nothing is loaded. Use play_items first.');
      }

      await RUN[action]({ active, playback, readContext, value });

      return describePlayback(readContext().playback);
    };
  },
};
