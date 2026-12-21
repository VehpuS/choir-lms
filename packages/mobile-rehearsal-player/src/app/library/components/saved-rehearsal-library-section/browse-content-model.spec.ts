import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveSavedSourceTitle,
  resolveSearchNoResultsMessage,
  resolveViewSources,
  shouldRenderCompositesView,
  shouldRenderRecordingsView,
} from './browse-content-model';

describe('resolveSearchNoResultsMessage', () => {
  it('names what was searched for each view that has no matches', () => {
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'radio',
        resultCounts: { files: 5, loops: 5, playlists: 5, tracks: 0 },
        view: 'tracks',
      }),
      'No saved tracks match "radio".',
    );
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'radio',
        resultCounts: { files: 5, loops: 0, playlists: 5, tracks: 5 },
        view: 'loops',
      }),
      'No saved loops match "radio".',
    );
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'radio',
        resultCounts: { files: 5, loops: 5, playlists: 0, tracks: 5 },
        view: 'playlists',
      }),
      'No playlists match "radio".',
    );
  });

  it('says nothing while there are results or no search is active', () => {
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'radio',
        resultCounts: { files: 0, loops: 0, playlists: 0, tracks: 3 },
        view: 'tracks',
      }),
      null,
    );
    assert.equal(
      resolveSearchNoResultsMessage({
        query: null,
        resultCounts: { files: 5, loops: 5, playlists: 5, tracks: 0 },
        view: 'tracks',
      }),
      null,
    );
  });

  it('names files for the Files view', () => {
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'radio',
        resultCounts: { files: 0, loops: 5, playlists: 5, tracks: 5 },
        view: 'files',
      }),
      'No files match "radio".',
    );
  });

  it('leaves Tags to its own empty state', () => {
    for (const view of ['tags'] as const) {
      assert.equal(
        resolveSearchNoResultsMessage({
          query: 'radio',
          resultCounts: { files: 0, loops: 0, playlists: 0, tracks: 0 },
          view,
        }),
        null,
      );
    }
  });
});

describe('the Recordings view', () => {
  it('renders only for the recordings view', () => {
    assert.equal(shouldRenderRecordingsView('recordings'), true);
    assert.equal(shouldRenderRecordingsView('tracks'), false);
  });

  it('leaves its empty state to the view itself', () => {
    assert.equal(
      resolveSearchNoResultsMessage({
        query: 'chorus',
        resultCounts: { files: 0, loops: 0, playlists: 0, tracks: 0 },
        view: 'recordings',
      }),
      null,
    );
  });
});

describe('shouldRenderCompositesView', () => {
  it('is true only for the Composites view', () => {
    assert.equal(shouldRenderCompositesView('composites'), true);
    assert.equal(shouldRenderCompositesView('tracks'), false);
  });
});

describe('YouTube view sources', () => {
  const track = { id: 'drive:a', mimeType: 'audio/mpeg' };
  const video = { id: 'youtube:b', mimeType: 'video/x-youtube' };

  it('lists only YouTube videos under YouTube and leaves them out of Tracks', () => {
    assert.deepEqual(resolveViewSources('youtube', [track, video]), [video]);
    assert.deepEqual(resolveViewSources('tracks', [track, video]), [track]);
    assert.deepEqual(resolveViewSources('files', [track, video]), [
      track,
      video,
    ]);
  });

  it('heads the YouTube list with YouTube videos', () => {
    assert.equal(
      resolveSavedSourceTitle({
        allCount: 3,
        formatCount: (visible, total) => `${visible} of ${total}`,
        isSearchResults: false,
        view: 'youtube',
        visibleCount: 2,
      }),
      'Saved YouTube videos (2 of 3)',
    );
    assert.equal(
      resolveSavedSourceTitle({
        allCount: 3,
        formatCount: (visible, total) => `${visible} of ${total}`,
        isSearchResults: true,
        view: 'tracks',
        visibleCount: 1,
      }),
      'Matching saved rehearsal tracks (1)',
    );
  });
});
