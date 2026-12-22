import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createTrackPlayableItem } from '@org/audio-library-models';

import { PLAYABLE_SOURCE } from '../../test-utils/library-test-fixtures.js';
import {
  buildRecentPlaylistItem,
  buildRecentRehearsalItem,
} from './history.js';
import { getRecentRowMeta, getRecentRowMetaParts } from './row-model.js';

const PLAYED_AT = '2026-06-01T09:00:00.000Z';
const TWO_HOURS_LATER = new Date('2026-06-01T11:00:00.000Z');

const track = buildRecentRehearsalItem({
  activePlayableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
  playedAt: PLAYED_AT,
});
const playlist = buildRecentPlaylistItem({
  lastEntryId: 'entry-1',
  playedAt: PLAYED_AT,
  playlistId: 'playlist-1',
  playlistName: 'Warmups',
});

describe('recents row meta parts', () => {
  it('splits the meta so the duration can stay whole when the lead truncates', () => {
    assert.deepEqual(
      getRecentRowMetaParts({
        isPlaying: false,
        now: TWO_HOURS_LATER,
        recentRehearsal: track,
      }),
      { lead: 'Last played 2 hr ago', duration: ' · 3:05' },
    );
  });

  it('has no duration part for a playlist', () => {
    assert.equal(
      getRecentRowMetaParts({
        isPlaying: false,
        now: TWO_HOURS_LATER,
        recentRehearsal: playlist,
      }).duration,
      '',
    );
  });

  it('joins back into the one-line meta', () => {
    const options = {
      isPlaying: false,
      now: TWO_HOURS_LATER,
      recentRehearsal: track,
    };
    const { duration, lead } = getRecentRowMetaParts(options);

    assert.equal(`${lead}${duration}`, getRecentRowMeta(options));
  });
});
