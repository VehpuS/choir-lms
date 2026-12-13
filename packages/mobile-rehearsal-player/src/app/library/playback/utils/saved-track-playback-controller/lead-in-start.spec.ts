import type {
  DriveAudioSource,
  ItemIntro,
  PlayableItem,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cancelActiveLeadIn,
  getActiveLeadIn,
} from '../../../intro/lead-in/active-lead-in.js';
import type {
  LeadInOutcome,
  LeadInPlayback,
  LeadInRequest,
} from '../../../intro/lead-in/lead-in-player.js';
import {
  startItemFromBeginning,
  type LeadInStartDependencies,
} from './lead-in-start.js';

const count: ItemIntro = {
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 1,
    accentDownbeat: true,
    showVisualCount: true,
  },
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'manual' },
  trimStartMs: 1_500,
};

const track = (intro?: ItemIntro) =>
  ({
    id: 'track:s1',
    kind: 'track',
    source: { id: 's1', name: 'Snow', intro } as DriveAudioSource,
    range: { startMs: 0, endMs: 60_000 },
  }) as unknown as PlayableItem;

const createPlayer = () => {
  const calls: string[] = [];

  return {
    calls,
    player: {
      seekTo: async (seconds: number) => {
        calls.push(`seek ${seconds}`);
      },
      play: async () => {
        calls.push('play');
      },
      pause: async () => {
        calls.push('pause');
      },
    },
  };
};

const pendingPlayback = (): LeadInPlayback => ({
  outcome: new Promise<LeadInOutcome>(() => undefined),
  skip: () => undefined,
  cancel: () => undefined,
  timing: { startedAtMs: 100, entryAtMs: 2_100 },
});

const dependencies = (
  playback: () => Promise<LeadInPlayback>,
  requests: LeadInRequest[] = [],
  overrides: Partial<LeadInStartDependencies> = {},
): LeadInStartDependencies => ({
  getIntroContext: () => ({
    lookup: { track: () => undefined, loop: () => undefined },
    playIntros: true,
  }),
  getShaping: () => ({ speedMultiplier: 0.8, pitchSemitones: 0 }),
  getLeadInPlayer: () => ({
    play: (request) => {
      requests.push(request);
      return playback();
    },
  }),
  ...overrides,
});

describe('startItemFromBeginning', () => {
  afterEach(() => {
    cancelActiveLeadIn();
  });

  it('seeks to the start point and leaves the start to the lead-in', async () => {
    const { calls, player } = createPlayer();
    const requests: LeadInRequest[] = [];
    const result = await startItemFromBeginning(
      { item: track(count), kind: 'start', player, plainStartSeconds: 0 },
      dependencies(async () => pendingPlayback(), requests),
    );

    assert.equal(result, 'lead-in');
    assert.deepEqual(calls, ['seek 1.5', 'pause']);
    assert.equal(requests[0]?.trackOffsetSeconds, 1.5);
    assert.equal(requests[0]?.rate, 0.8);
    assert.equal(getActiveLeadIn()?.entryAtMs, 2_100);
    assert.equal(getActiveLeadIn()?.startSeconds, 1.5);
  });

  it('plays from the item start when the start plays no intro', async () => {
    const { calls, player } = createPlayer();

    assert.equal(
      await startItemFromBeginning(
        {
          item: track(),
          kind: 'start',
          player,
          plainStartSeconds: 0,
          currentSeconds: 0,
        },
        dependencies(async () => pendingPlayback()),
      ),
      'plain',
    );
    assert.deepEqual(calls, ['play']);

    const intros = createPlayer();

    await startItemFromBeginning(
      {
        item: track(count),
        kind: 'start',
        player: intros.player,
        plainStartSeconds: 0,
      },
      dependencies(async () => pendingPlayback(), [], {
        getIntroContext: () => ({
          lookup: { track: () => undefined, loop: () => undefined },
          playIntros: false,
        }),
      }),
    );
    // Intros off: the track's true start, not the intro's start point.
    assert.deepEqual(intros.calls, ['seek 0', 'play']);
  });

  it('starts the item itself when the lead-in was skipped before it began', async () => {
    const { calls, player } = createPlayer();

    assert.equal(
      await startItemFromBeginning(
        {
          item: track(count),
          kind: 'queue-advance',
          player,
          plainStartSeconds: 0,
        },
        dependencies(async () => ({
          outcome: Promise.resolve('skipped'),
          skip: () => undefined,
          cancel: () => undefined,
        })),
      ),
      'plain',
    );
    assert.deepEqual(calls, ['seek 1.5', 'pause', 'play']);
    assert.equal(getActiveLeadIn(), null);
  });

  it('plays without a lead-in where there is no lead-in player', async () => {
    const { calls, player } = createPlayer();

    await startItemFromBeginning(
      { item: track(count), kind: 'restart', player, plainStartSeconds: 0 },
      dependencies(async () => pendingPlayback(), [], {
        getLeadInPlayer: () => null,
      }),
    );
    assert.deepEqual(calls, ['seek 1.5', 'play']);
  });

  it('stops a lead-in whose item was paused while it was starting', async () => {
    const { calls, player } = createPlayer();
    const cancelled: string[] = [];

    const result = await startItemFromBeginning(
      { item: track(count), kind: 'start', player, plainStartSeconds: 0 },
      dependencies(async () => {
        cancelActiveLeadIn();
        return {
          ...pendingPlayback(),
          cancel: () => {
            cancelled.push('cancel');
          },
        };
      }),
    );

    assert.equal(result, 'plain');
    assert.deepEqual(calls, ['seek 1.5', 'pause']);
    assert.deepEqual(cancelled, ['cancel']);
    assert.equal(getActiveLeadIn(), null);
  });
});
