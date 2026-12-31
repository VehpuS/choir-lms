import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createLoopPlayableItem,
  createTrackPlayableItem,
} from '@org/audio-library-models';

import { buildMockLoop } from '../../../test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../../test-support/mock-library/mock-library-fixtures';
import { createTransientPlaybackSessionFromItems } from '../../library/playlists/utils/transient-queue-session';
import { createTestApp } from './agent-context-fixture';
import type { AgentPlayback } from './agent-tool-context';
import { assertIncludes } from './assert-includes';
import { controlPlaybackTool } from './control-playback';

const alto = buildMockSource('Alto');
const tenor = buildMockSource('Tenor');
const loop = buildMockLoop(alto, 'Bars', { endMs: 20_000, startMs: 12_000 });
const items = [alto, tenor].map((source) => createTrackPlayableItem(source));
const session = createTransientPlaybackSessionFromItems({
  items,
  repeatMode: 'off',
});

const setUp = (playback: Partial<AgentPlayback> = {}) => {
  const calls: unknown[] = [];
  const app = createTestApp((update) => ({
    playback: {
      activePlayableItem: items[0],
      pauseActivePlayback: async () => {
        calls.push('pause');
        update.playback({ playbackState: 'paused' });
        return true;
      },
      playbackState: 'playing',
      seekActivePlaybackToPosition: async (position) => {
        calls.push(['seek', position]);
        update.playback({ progress: { position } });
      },
      shaping: {
        canShapePitch: true,
        effective: { pitchSemitones: 0, speedMultiplier: 1 },
        onSetPitchSemitones: (pitchSemitones) => {
          const { shaping } = app.read().playback;

          update.playback({
            shaping: {
              ...shaping,
              effective: { ...shaping.effective, pitchSemitones },
            },
          });
        },
        onSetSpeedMultiplier: (speedMultiplier) => {
          const { shaping } = app.read().playback;

          update.playback({
            shaping: {
              ...shaping,
              effective: { ...shaping.effective, speedMultiplier },
            },
          });
        },
      },
      skipToNextItem: async () => {
        calls.push('next');
        update.playback({
          activePlayableItem: items[1],
          activePlaylistSession: { ...session, currentIndex: 1 },
        });
      },
      toggleActivePlayback: async () => {
        calls.push('toggle');
        update.playback({ playbackState: 'playing' });
      },
      ...playback,
    },
  }));

  return { app, calls };
};

const control = (
  { app }: ReturnType<typeof setUp>,
  action: string,
  value?: number,
) => app.run(controlPlaybackTool, { action, value });

describe('control_playback', () => {
  it('plays only when nothing plays, since the button would pause', async () => {
    const playing = setUp();
    const paused = setUp({ playbackState: 'paused' });
    const inIntro = setUp({
      isIntroPlaying: () => true,
      playbackState: 'paused',
    });

    assertIncludes(await control(playing, 'play'), { state: 'playing' });
    assertIncludes(await control(paused, 'play'), { state: 'playing' });
    await control(inIntro, 'play');
    assert.deepEqual(
      [playing.calls, paused.calls, inIntro.calls],
      [[], ['toggle'], []],
    );
  });

  it('pauses, and answers with where it is', async () => {
    assertIncludes(await control(setUp(), 'pause'), { state: 'paused' });
  });

  it("moves to a time from the item's own start", async () => {
    const inLoop = setUp({
      activePlayableItem: createLoopPlayableItem(loop, alto),
    });

    assertIncludes(await control(inLoop, 'seek', 3), { positionSeconds: 3 });
    assert.deepEqual(inLoop.calls, [['seek', 15]]);
    await assert.rejects(control(inLoop, 'seek', 9), /only 8 seconds long/);
  });

  it('goes to the next item, and says when there is none', async () => {
    assertIncludes(
      await control(setUp({ activePlaylistSession: session }), 'next'),
      { state: 'playing' },
    );
    await assert.rejects(control(setUp(), 'next'), /Nothing comes next/);
    await assert.rejects(
      control(
        setUp({ activePlaylistSession: { ...session, currentIndex: 1 } }),
        'next',
      ),
      /Nothing comes next/,
    );
  });

  it('sets the speed and the pitch', async () => {
    const app = setUp();

    await control(app, 'set_speed', 0.8);
    assertIncludes(await control(app, 'set_pitch', -2), {
      pitchSemitones: -2,
      speed: 0.8,
    });
  });

  it('says why the speed or pitch cannot change', async () => {
    const { shaping } = setUp().app.read().playback;

    await assert.rejects(
      control(
        setUp({ shaping: { ...shaping, lockedReason: 'You are recording.' } }),
        'set_speed',
        1,
      ),
      /You are recording/,
    );
    await assert.rejects(
      control(
        setUp({
          shaping: {
            ...shaping,
            canShapePitch: false,
            pitchUnavailableReason: 'YouTube keeps its pitch.',
          },
        }),
        'set_pitch',
        1,
      ),
      /YouTube keeps its pitch/,
    );
  });

  it('checks the call before anyone is asked', () => {
    const wrong: [Record<string, unknown>, RegExp][] = [
      [{}, /"action" is required/],
      [{ action: 'stop' }, /must be one of/],
      [{ action: 'play', value: 3 }, /takes no "value"/],
      [{ action: 'seek' }, /seconds from/],
      [{ action: 'seek', value: Infinity }, /seconds from/],
      [{ action: 'set_speed', value: 3 }, /from 0.25 to 2/],
      [{ action: 'set_pitch', value: 0.5 }, /whole semitones/],
    ];

    for (const [input, message] of wrong) {
      assert.throws(() => controlPlaybackTool.prepare(input), message);
    }
  });

  it('says when nothing is loaded', async () => {
    await assert.rejects(
      control(setUp({ activePlayableItem: null }), 'play'),
      /Nothing is loaded/,
    );
  });
});
