import type { ItemStartKind, PlayableItem } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { createBackToStart } from './back-to-start.js';
import { isResumeAStart } from './resume-start.js';
import { trackPlayerState } from './shared.js';
import {
  armStartFromBeginning,
  disarmStartFromBeginning,
} from './start-from-beginning-arm.js';

const item = {
  id: 'track:s1',
  kind: 'track',
  range: { startMs: 4_000, endMs: 60_000 },
} as unknown as PlayableItem;

const createCommands = () => {
  const calls: string[] = [];

  return {
    calls,
    commands: {
      restartFromBeginning: async (_: PlayableItem, kind: ItemStartKind) => {
        calls.push(`restart:${kind}`);
      },
      seekActivePlayableItemTo: async (_: PlayableItem, seconds: number) => {
        calls.push(`seek:${seconds}`);
      },
    },
  };
};

const session = (hasCompleted: boolean) =>
  ({ current: { hasCompleted } }) as never;

afterEach(disarmStartFromBeginning);

describe('Back to start', () => {
  it('starts a playing item again from its start, with its intro', async () => {
    const { calls, commands } = createCommands();

    await createBackToStart(
      { playbackState: trackPlayerState.Playing },
      commands,
      async () => 7,
    )(item);

    assert.deepEqual(calls, ['restart:restart']);
  });

  it('moves a paused item to its start point, and its next Play is a start', async () => {
    const { calls, commands } = createCommands();

    await createBackToStart(
      { playbackState: trackPlayerState.Paused },
      commands,
      async () => 7,
    )(item);

    assert.deepEqual(calls, ['seek:7']);

    const options = {
      activePlaylistSessionRef: { current: null },
      playbackState: trackPlayerState.Paused,
    };

    assert.equal(isResumeAStart(options, item), true);
    assert.equal(isResumeAStart(options, item), false);
  });
});

describe('isResumeAStart', () => {
  it('treats Play after the end or a finished queue as a start, and a plain resume as not', () => {
    const paused = trackPlayerState.Paused;
    const none = { current: null };

    assert.equal(
      isResumeAStart(
        {
          activePlaylistSessionRef: none,
          playbackState: trackPlayerState.Ended,
        },
        item,
      ),
      true,
    );
    assert.equal(
      isResumeAStart(
        { activePlaylistSessionRef: session(true), playbackState: paused },
        item,
      ),
      true,
    );
    assert.equal(
      isResumeAStart(
        { activePlaylistSessionRef: session(false), playbackState: paused },
        item,
      ),
      false,
    );

    armStartFromBeginning({ ...item, id: 'track:other' });
    assert.equal(
      isResumeAStart(
        { activePlaylistSessionRef: none, playbackState: paused },
        item,
      ),
      false,
    );
  });
});
