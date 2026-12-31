import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildAgentContext, runTool } from './agent-context-fixture';
import { assertIncludes } from './assert-includes';
import {
  createLoopPlayableItem,
  createTrackPlayableItem,
} from '@org/audio-library-models';

import { buildMockLoop } from '../../../test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../../test-support/mock-library/mock-library-fixtures';
import type { AgentPlayback } from './agent-tool-context';
import { getPlaybackTool } from './get-playback';
import { agentItemRefs } from './item-refs';

const alto = buildMockSource('Kyrie alto');
const tenor = buildMockSource('Kyrie tenor');
const loop = buildMockLoop(alto, 'Tricky bars', {
  endMs: 20_000,
  startMs: 12_000,
});

const read = (playback: Partial<AgentPlayback>) =>
  runTool(getPlaybackTool, {}, { playback });

describe('get_playback', () => {
  it('says when nothing is loaded', () => {
    assert.deepEqual(read({}), { state: 'nothing loaded' });
  });

  it('reports a track as the playback screen shows it', () => {
    assert.deepEqual(
      read({
        activePlayableItem: createTrackPlayableItem(alto),
        playbackState: 'playing',
        progress: { position: 42.5 },
        shaping: {
          ...buildAgentContext().playback.shaping,
          effective: { pitchSemitones: -2, speedMultiplier: 0.8 },
        },
      }),
      {
        state: 'playing',
        item: {
          kind: 'track',
          name: 'Kyrie alto',
          ref: agentItemRefs.refFor('track', alto.id),
        },
        lengthSeconds: 180,
        pitchSemitones: -2,
        positionSeconds: 42.5,
        speed: 0.8,
      },
    );
  });

  it('says when only the intro plays', () => {
    assertIncludes(
      read({
        activePlayableItem: createTrackPlayableItem(alto),
        isIntroPlaying: () => true,
        playbackState: 'paused',
      }),
      { state: 'playing its intro' },
    );
  });

  it("counts a loop from the loop's own start", () => {
    assertIncludes(
      read({
        activePlayableItem: createLoopPlayableItem(loop, alto),
        isPreparing: true,
        playbackState: 'paused',
        progress: { position: 15 },
      }),
      {
        state: 'loading',
        item: {
          kind: 'loop',
          name: 'Tricky bars',
          ref: agentItemRefs.refFor('loop', loop.id),
        },
        lengthSeconds: 8,
        positionSeconds: 3,
      },
    );
  });

  it('says where it is in the queue and what comes next', () => {
    const items = [alto, tenor].map((source) =>
      createTrackPlayableItem(source),
    );

    assertIncludes(
      read({
        activePlayableItem: items[0] ?? null,
        activePlaylistSession: {
          currentIndex: 0,
          hasCompleted: false,
          playlistId: 'warmups',
          playlistName: 'Warmups',
          queue: {
            items,
            mode: 'shuffle',
            playlistId: 'warmups',
            repeatMode: 'all',
          },
          requestedItemCount: 2,
        },
        playbackState: 'paused',
      }),
      {
        state: 'paused',
        queue: {
          itemCount: 2,
          name: 'Warmups',
          next: [
            {
              kind: 'track',
              name: 'Kyrie tenor',
              ref: agentItemRefs.refFor('track', tenor.id),
            },
          ],
          position: 1,
          repeat: 'all',
          shuffled: true,
        },
      },
    );
  });
});
