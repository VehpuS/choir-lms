/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createCompositePlayableItem,
  createCompositeSource,
  createLoopPlayableItem,
  createTrackPlayableItem,
} from '@org/audio-library-models';

import {
  AUTHORIZED_STATE,
  PLAYABLE_SOURCE,
  SAVED_LOOP,
  UNSUPPORTED_SOURCE,
} from '../../../test-utils/library-test-fixtures.js';
import {
  createSavedTrackPlaybackAuthorizationIssue,
  createSavedTrackPlaybackPreconditionIssue,
  createSavedTrackPlaybackRequest,
  createSavedTrackPlaybackRuntimeIssue,
  getSavedTrackPlaybackActionCopy,
  getSavedTrackPlaybackItemIssue,
  getSavedTrackPlaybackStatusCopy,
  hasPlayableItemChanged,
  isTrackPlayerAlreadyInitializedError,
  resolveSynchronizedPlayableItem,
  shouldRepeatSingleItemPlayback,
} from './saved-track-playback-view-model.js';
import { YouTubeUnavailableError } from '../../youtube/youtube-unavailable-error.js';

describe('saved track playback view-model', () => {
  it('says why a YouTube video will not play and where to watch it', () => {
    const issue = createSavedTrackPlaybackRuntimeIssue(
      createTrackPlayableItem(PLAYABLE_SOURCE),
      new YouTubeUnavailableError(150),
    );

    assert.equal(issue.title, 'Video unavailable');
    assert.match(issue.message, /owner of this video/);
    assert.match(issue.message, /Open in YouTube/);
  });

  it('creates a full-track playback request with a Drive media URL and bearer token', () => {
    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken: 'drive-token',
      playableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
    });

    assert.deepEqual(playbackRequest.playableItem, {
      id: 'track:drive:alto-line',
      kind: 'track',
      title: 'Alto Line.mp3',
      sourceId: 'drive:alto-line',
      source: PLAYABLE_SOURCE,
      range: {
        startMs: 0,
        endMs: 185000,
      },
      playlistId: undefined,
      description: 'Full track',
    });
    assert.deepEqual(playbackRequest.track, {
      id: 'track:drive:alto-line',
      url: 'https://www.googleapis.com/drive/v3/files/alto-line?alt=media&supportsAllDrives=true',
      title: 'Alto Line.mp3',
      description: 'Full track',
      duration: 185,
      contentType: 'audio/mpeg',
      sourceVersion: PLAYABLE_SOURCE.modifiedTime,
      headers: {
        Authorization: 'Bearer drive-token',
      },
    });
  });

  it('uses a distinct TrackPlayer id for playlist queue entries', () => {
    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken: 'drive-token',
      playableItem: createTrackPlayableItem(
        PLAYABLE_SOURCE,
        'playlist-1',
        'entry-1',
      ),
    });

    assert.equal(playbackRequest.track.id, 'track:drive:alto-line:entry-1');
    assert.equal(playbackRequest.playableItem.playlistEntryId, 'entry-1');
  });

  it('lets a YouTube track play while Drive access has expired, since it needs no Drive', () => {
    const signedOut: typeof AUTHORIZED_STATE = {
      scope: AUTHORIZED_STATE.scope,
      status: 'expired',
    };
    const youtube = createTrackPlayableItem({
      ...PLAYABLE_SOURCE,
      driveFileId: '',
      mimeType: 'video/x-youtube',
      youtubeVideoId: 'dQw4w9WgXcQ',
    });

    assert.equal(
      createSavedTrackPlaybackPreconditionIssue(signedOut, youtube),
      null,
    );
  });

  it('blocks full-track playback when a saved source is unavailable', () => {
    const issue = createSavedTrackPlaybackPreconditionIssue(
      AUTHORIZED_STATE,
      createTrackPlayableItem({
        ...PLAYABLE_SOURCE,
        availability: {
          status: 'unavailable',
          reason: 'authorization-required',
          message:
            'Reconnect Google Drive to restore this saved rehearsal track.',
        },
      }),
    );

    assert.deepEqual(issue, {
      playableItemId: 'track:drive:alto-line',
      sourceId: 'drive:alto-line',
      title: 'Track unavailable',
      message: 'Reconnect Google Drive to restore this saved rehearsal track.',
    });
  });

  it('creates reconnect guidance for authorization failures during playback', () => {
    assert.deepEqual(
      createSavedTrackPlaybackAuthorizationIssue({
        playableItemId: 'track:drive:alto-line',
        sourceId: 'drive:alto-line',
      }),
      {
        playableItemId: 'track:drive:alto-line',
        sourceId: 'drive:alto-line',
        title: 'Google Drive access required',
        message:
          'Reconnect Google Drive before saved-library playback can continue.',
      },
    );
  });

  it('computes play, pause, resume, and replay labels for saved-track playback', () => {
    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken: 'drive-token',
      playableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
    });

    assert.deepEqual(
      getSavedTrackPlaybackActionCopy({
        activePlayableItem: null,
        isPreparing: false,
        playableItem: playbackRequest.playableItem,
        playbackState: undefined,
      }),
      {
        disabled: false,
        label: 'Play',
      },
    );
    assert.deepEqual(
      getSavedTrackPlaybackActionCopy({
        activePlayableItem: playbackRequest.playableItem,
        isPreparing: false,
        playableItem: playbackRequest.playableItem,
        playbackState: 'playing',
      }),
      {
        disabled: false,
        label: 'Pause',
      },
    );
    assert.deepEqual(
      getSavedTrackPlaybackActionCopy({
        activePlayableItem: playbackRequest.playableItem,
        isPreparing: false,
        playableItem: playbackRequest.playableItem,
        playbackState: 'paused',
      }),
      {
        disabled: false,
        label: 'Resume',
      },
    );
    assert.deepEqual(
      getSavedTrackPlaybackActionCopy({
        activePlayableItem: playbackRequest.playableItem,
        isPreparing: false,
        playableItem: playbackRequest.playableItem,
        playbackState: 'ended',
      }),
      {
        disabled: false,
        label: 'Replay',
      },
    );

    const loopPlayableItem = createLoopPlayableItem(
      SAVED_LOOP,
      PLAYABLE_SOURCE,
    );

    assert.deepEqual(
      getSavedTrackPlaybackActionCopy({
        activePlayableItem: loopPlayableItem,
        isPreparing: false,
        playableItem: playbackRequest.playableItem,
        playbackState: 'playing',
      }),
      {
        disabled: false,
        label: 'Play',
      },
    );
  });

  it('summarizes active playback and maps playback failures back to the source card', () => {
    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken: 'drive-token',
      playableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
    });
    const loopPlayableItem = createLoopPlayableItem(
      SAVED_LOOP,
      PLAYABLE_SOURCE,
    );
    const playbackIssue = {
      playableItemId: loopPlayableItem.id,
      sourceId: PLAYABLE_SOURCE.id,
      title: 'Playback failed',
      message:
        'The saved rehearsal library could not play "Alto Line.mp3". network timeout',
    };

    assert.deepEqual(
      getSavedTrackPlaybackStatusCopy({
        activePlayableItem: playbackRequest.playableItem,
        durationSeconds: 185,
        isPreparing: false,
        issue: null,
        playbackState: 'playing',
        positionSeconds: 42,
      }),
      {
        title: 'Now playing',
        message: 'Alto Line.mp3 • 0:42 of 3:05.',
        tone: 'ready',
      },
    );
    assert.equal(
      getSavedTrackPlaybackItemIssue(playbackIssue, loopPlayableItem),
      'The saved rehearsal library could not play "Alto Line.mp3". network timeout',
    );
    assert.equal(
      getSavedTrackPlaybackItemIssue(
        playbackIssue,
        createTrackPlayableItem(UNSUPPORTED_SOURCE),
      ),
      undefined,
    );
  });

  it('resolves updated playable item data from synced library state', () => {
    const activeLoop = createLoopPlayableItem(SAVED_LOOP, PLAYABLE_SOURCE);
    const renamedLoop = {
      ...SAVED_LOOP,
      name: 'Entrance cue revised',
      startMs: 15000,
      endMs: 24000,
    };
    const syncedLoop = resolveSynchronizedPlayableItem({
      loops: [renamedLoop],
      playableItem: activeLoop,
      sources: [PLAYABLE_SOURCE],
    });

    assert.deepEqual(syncedLoop, {
      ...activeLoop,
      title: 'Entrance cue revised',
      range: {
        startMs: 15000,
        endMs: 24000,
      },
    });
    assert.equal(hasPlayableItemChanged(activeLoop, syncedLoop), true);
  });

  it('resolves to null when the active track source has been removed from the library', () => {
    const activeTrack = createTrackPlayableItem(PLAYABLE_SOURCE);

    const syncedTrack = resolveSynchronizedPlayableItem({
      loops: [],
      playableItem: activeTrack,
      sources: [],
    });

    assert.equal(syncedTrack, null);
    assert.equal(hasPlayableItemChanged(activeTrack, syncedTrack), true);
  });

  it('keeps an active composite as it is, since it is neither a saved track nor a loop', () => {
    const activeComposite = createCompositePlayableItem({
      createdAt: '2026-05-10T10:00:00.000Z',
      id: 'composite-1',
      markers: [],
      name: 'Seeded SATB',
      stems: [],
    });

    assert.equal(
      resolveSynchronizedPlayableItem({
        loops: [],
        playableItem: activeComposite,
        sources: [],
      }),
      activeComposite,
    );
  });

  it("keeps a composite's loop on the composite's source, which is not among the tracks", () => {
    const compositeSource = createCompositeSource(
      {
        createdAt: '2026-05-10T10:00:00.000Z',
        id: 'composite-1',
        markers: [],
        name: 'Seeded SATB',
      },
      { durationMs: 60000 },
    );
    const compositeLoop = {
      ...SAVED_LOOP,
      ownerKind: 'composite' as const,
      sourceId: compositeSource.id,
    };
    const activeLoop = createLoopPlayableItem(compositeLoop, compositeSource);

    const syncedLoop = resolveSynchronizedPlayableItem({
      loops: [compositeLoop],
      playableItem: activeLoop,
      sources: [PLAYABLE_SOURCE],
    });

    assert.deepEqual(syncedLoop, activeLoop);
    assert.equal(hasPlayableItemChanged(activeLoop, syncedLoop), false);
  });

  it('resolves to null when the active loop has been removed from the library', () => {
    const activeLoop = createLoopPlayableItem(SAVED_LOOP, PLAYABLE_SOURCE);

    const syncedLoop = resolveSynchronizedPlayableItem({
      loops: [],
      playableItem: activeLoop,
      sources: [PLAYABLE_SOURCE],
    });

    assert.equal(syncedLoop, null);
    assert.equal(hasPlayableItemChanged(activeLoop, syncedLoop), true);
  });

  it('only repeats standalone playback when repeat-one mode is active', () => {
    assert.equal(shouldRepeatSingleItemPlayback('off'), false);
    assert.equal(shouldRepeatSingleItemPlayback('one'), true);
    assert.equal(shouldRepeatSingleItemPlayback('all'), false);
  });

  it('recognizes TrackPlayer already-initialized setup errors', () => {
    assert.equal(
      isTrackPlayerAlreadyInitializedError({
        code: 'player_already_initialized',
      }),
      true,
    );
    assert.equal(
      isTrackPlayerAlreadyInitializedError({
        message: 'The player has already been initialized via setupPlayer.',
      }),
      true,
    );
    assert.equal(
      isTrackPlayerAlreadyInitializedError(new Error('network timeout')),
      false,
    );
  });
});
