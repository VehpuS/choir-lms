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
  getIntroContext: async () => ({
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

const twoBars: ItemIntro = {
  ...count,
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 2,
    accentDownbeat: true,
    showVisualCount: true,
  },
};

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
        getIntroContext: async () => ({
          lookup: { track: () => undefined, loop: () => undefined },
          playIntros: false,
        }),
      }),
    );
    // Intros off: the track's true start, not the intro's start point.
    assert.deepEqual(intros.calls, ['seek 0', 'play']);
  });

  it('waits for the stored Play intros choice before deciding', async () => {
    const { calls, player } = createPlayer();
    const requests: LeadInRequest[] = [];

    assert.equal(
      await startItemFromBeginning(
        {
          item: track(count),
          kind: 'start',
          player,
          plainStartSeconds: 0,
        },
        dependencies(async () => pendingPlayback(), requests, {
          // As after a reload: the stored choice is read asynchronously.
          getIntroContext: async () => {
            await new Promise((resolve) => setTimeout(resolve, 5));

            return {
              lookup: { track: () => undefined, loop: () => undefined },
              playIntros: false,
            };
          },
        }),
      ),
      'plain',
    );
    assert.deepEqual(calls, ['seek 0', 'play']);
    assert.equal(requests.length, 0);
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

  it("previews an edited intro's last bar, then stops in the music", async () => {
    const { calls, player } = createPlayer();
    const requests: LeadInRequest[] = [];
    const timers: { run: () => void; ms: number }[] = [];
    const result = await startItemFromBeginning(
      { item: track(), kind: 'start', player, plainStartSeconds: 0 },
      dependencies(async () => pendingPlayback(), requests, {
        // Intros are off, and the item has none saved: the preview plays anyway.
        getIntroContext: async () => ({
          lookup: { track: () => undefined, loop: () => undefined },
          playIntros: false,
        }),
        takePreview: () => twoBars,
        now: () => 100,
        setTimeout: (run, ms) => {
          timers.push({ run, ms });
        },
      }),
    );

    assert.equal(result, 'lead-in');
    assert.equal(requests[0]?.plan.beats.length, 4);
    assert.equal(requests[0]?.plan.beats[0]?.bar, 2);
    // Music comes in at 2 100 ms; the preview stops 4 s after.
    assert.equal(timers[0]?.ms, 6_000);

    timers[0]?.run();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(calls, ['seek 1.5', 'pause', 'pause', 'seek 1.5']);
    assert.equal(getActiveLeadIn(), null);
  });

  it('leaves the item playing when it was paused before the preview stops', async () => {
    const { calls, player } = createPlayer();
    const timers: (() => void)[] = [];

    await startItemFromBeginning(
      { item: track(count), kind: 'start', player, plainStartSeconds: 0 },
      dependencies(async () => pendingPlayback(), [], {
        takePreview: () => count,
        setTimeout: (run) => {
          timers.push(run);
        },
      }),
    );
    cancelActiveLeadIn();
    timers[0]?.();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.deepEqual(calls, ['seek 1.5', 'pause']);
  });

  it('starts a YouTube track plainly, without its intro', async () => {
    const { calls, player } = createPlayer();
    const requests: LeadInRequest[] = [];
    const youTube = track(count);
    const item = {
      ...youTube,
      source: { ...youTube.source, mimeType: 'video/x-youtube' },
    } as PlayableItem;
    const result = await startItemFromBeginning(
      { item, kind: 'start', player, plainStartSeconds: 0 },
      dependencies(async () => pendingPlayback(), requests),
    );

    assert.equal(result, 'plain');
    assert.equal(requests.length, 0);
    assert.deepEqual(calls, ['seek 0', 'play']);
  });
});
