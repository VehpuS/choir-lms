/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  requestSavedItemAction,
  resolveSavedItemShortcuts,
  subscribeToSavedItemRequests,
} from './saved-item-requests.js';

describe('saved item requests', () => {
  it('delivers a request to its subscribers until they leave', () => {
    const actions: string[] = [];
    const unsubscribe = subscribeToSavedItemRequests((request) => {
      actions.push(`${request.action}:${request.id}`);
    });

    requestSavedItemAction({ action: 'edit-tags', id: 'a', kind: 'track' });
    unsubscribe();
    requestSavedItemAction({ action: 'edit-tags', id: 'b', kind: 'track' });

    assert.deepEqual(actions, ['edit-tags:a']);
  });
});

describe('resolveSavedItemShortcuts', () => {
  it('offers nothing for an item that is not saved', () => {
    assert.deepEqual(
      resolveSavedItemShortcuts({
        hasLyrics: false,
        isSaved: false,
        item: { kind: 'track', sourceId: 'drive:a' },
      }),
      [],
    );
  });

  it('offers a playing composite its lyrics, combined sheet music, markers and loops, even though it is not a saved track', () => {
    assert.deepEqual(
      resolveSavedItemShortcuts({
        hasLyrics: false,
        isSaved: false,
        item: { kind: 'composite', sourceId: 'c1' },
      }).map(({ id, request }) => [id, request.action, request.id]),
      [
        ['add-to-playlist', 'composite-add-to-playlist', 'c1'],
        ['edit-lyrics', 'edit-lyrics', 'c1'],
        ['sheet-music', 'composite-sheet-music', 'c1'],
        ['markers', 'markers', 'c1'],
        ['make-loop', 'make-loop', 'c1'],
        ['view-track-loops', 'view-track-loops', 'c1'],
      ],
    );
  });

  it("offers a composite's saved loop the composite's lyrics and sheet music and the loop's own actions", () => {
    assert.deepEqual(
      resolveSavedItemShortcuts({
        hasLyrics: true,
        isSaved: true,
        item: {
          kind: 'loop',
          loopId: 'loop-1',
          source: { mimeType: 'audio/x-composite' },
          sourceId: 'c1',
        },
      }).map(({ label, request }) => [label, request.action, request.id]),
      [
        ['Add to playlist', 'add-to-playlist', 'loop-1'],
        ['Edit tags', 'edit-tags', 'loop-1'],
        ['Edit lyrics', 'edit-lyrics', 'c1'],
        ['Sheet music', 'composite-sheet-music', 'c1'],
        ['Markers', 'markers', 'loop-1'],
        ['Edit loop', 'edit-loop', 'loop-1'],
        ['Remove from library', 'remove-from-library', 'loop-1'],
      ],
    );
  });

  it('offers the library item actions for a saved track, including its loops', () => {
    const shortcuts = resolveSavedItemShortcuts({
      hasLyrics: false,
      isSaved: true,
      item: { kind: 'track', sourceId: 'drive:a' },
    });

    assert.deepEqual(
      shortcuts.map(({ id }) => id),
      [
        'add-to-playlist',
        'edit-tags',
        'edit-lyrics',
        'sheet-music',
        'original-recording',
        'markers',
        'intro',
        'make-loop',
        'view-track-loops',
        'remove-from-library',
      ],
    );
    assert.ok(shortcuts.every(({ request }) => request.id === 'drive:a'));
  });

  it('addresses a loop by its own id and swaps the track-only actions for editing the loop', () => {
    const shortcuts = resolveSavedItemShortcuts({
      hasLyrics: false,
      isSaved: true,
      item: { kind: 'loop', loopId: 'loop-1', sourceId: 'drive:a' },
    });

    assert.deepEqual(
      shortcuts.map(({ id }) => id),
      [
        'add-to-playlist',
        'edit-tags',
        'edit-lyrics',
        'sheet-music',
        'original-recording',
        'markers',
        'intro',
        'edit-loop',
        'remove-from-library',
      ],
    );
    assert.ok(
      shortcuts.every(
        ({ request }) => request.id === 'loop-1' && request.kind === 'loop',
      ),
    );
  });

  it('leaves Intro out for a YouTube track, which cannot time one', () => {
    const ids = (mimeType: string) =>
      resolveSavedItemShortcuts({
        hasLyrics: false,
        isSaved: true,
        item: { kind: 'track', source: { mimeType }, sourceId: 'drive:a' },
      }).map(({ id }) => id);

    assert.equal(ids('audio/mpeg').includes('intro'), true);
    assert.equal(ids('video/x-youtube').includes('intro'), false);
  });

  it('reads Edit lead-in for an item with its own intro, and Add lead-in before', () => {
    const labelFor = (hasIntro?: boolean) =>
      resolveSavedItemShortcuts({
        hasIntro,
        hasLyrics: false,
        isSaved: true,
        item: { kind: 'loop', loopId: 'loop-1', sourceId: 'drive:a' },
      }).find(({ id }) => id === 'intro')?.label;

    assert.equal(labelFor(true), 'Edit lead-in');
    assert.equal(labelFor(false), 'Add lead-in');
    assert.equal(labelFor(), 'Add lead-in');
  });

  it('reads Edit lyrics once the owning track has lyrics, and Lyrics before', () => {
    const labelFor = (hasLyrics: boolean) =>
      resolveSavedItemShortcuts({
        hasLyrics,
        isSaved: true,
        item: { kind: 'track', sourceId: 'drive:a' },
      }).find(({ id }) => id === 'edit-lyrics')?.label;

    assert.equal(labelFor(false), 'Lyrics');
    assert.equal(labelFor(true), 'Edit lyrics');
  });
});

describe('the Sheet music shortcut', () => {
  it('always reads Sheet music and addresses the track or loop it was opened from', () => {
    const shortcutFor = (
      item: Parameters<typeof resolveSavedItemShortcuts>[0]['item'],
    ) =>
      resolveSavedItemShortcuts({ hasLyrics: true, isSaved: true, item }).find(
        ({ id }) => id === 'sheet-music',
      );

    assert.deepEqual(shortcutFor({ kind: 'track', sourceId: 'drive:a' }), {
      id: 'sheet-music',
      label: 'Sheet music',
      request: { action: 'sheet-music', id: 'drive:a', kind: 'track' },
    });
    assert.deepEqual(
      shortcutFor({ kind: 'loop', loopId: 'loop-1', sourceId: 'drive:a' })
        ?.request,
      { action: 'sheet-music', id: 'loop-1', kind: 'loop' },
    );
  });
});

describe('the Original recording shortcut', () => {
  it('addresses the track or loop it was opened from', () => {
    const shortcutFor = (
      item: Parameters<typeof resolveSavedItemShortcuts>[0]['item'],
    ) =>
      resolveSavedItemShortcuts({ hasLyrics: true, isSaved: true, item }).find(
        ({ id }) => id === 'original-recording',
      );

    assert.deepEqual(shortcutFor({ kind: 'track', sourceId: 'drive:a' }), {
      id: 'original-recording',
      label: 'Original recording',
      request: { action: 'original-recording', id: 'drive:a', kind: 'track' },
    });
    assert.deepEqual(
      shortcutFor({ kind: 'loop', loopId: 'loop-1', sourceId: 'drive:a' })
        ?.request,
      { action: 'original-recording', id: 'loop-1', kind: 'loop' },
    );
  });
});

describe('the Markers shortcut', () => {
  it('always reads Markers and addresses the track or loop it was opened from', () => {
    const shortcutFor = (
      item: Parameters<typeof resolveSavedItemShortcuts>[0]['item'],
    ) =>
      resolveSavedItemShortcuts({ hasLyrics: true, isSaved: true, item }).find(
        ({ id }) => id === 'markers',
      );

    assert.deepEqual(shortcutFor({ kind: 'track', sourceId: 'drive:a' }), {
      id: 'markers',
      label: 'Markers',
      request: { action: 'markers', id: 'drive:a', kind: 'track' },
    });
    assert.deepEqual(
      shortcutFor({ kind: 'loop', loopId: 'loop-1', sourceId: 'drive:a' })
        ?.request,
      { action: 'markers', id: 'loop-1', kind: 'loop' },
    );
  });
});
