import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  subscribeToSavedItemRequests,
  type SavedLibraryRequest,
} from '../components/saved-item-menu/saved-item-requests';
import {
  createOriginalRecordingMenuState,
  resolveOriginalRecordingMenuActions,
} from './original-recording-menu-action';

describe('resolveOriginalRecordingMenuActions', () => {
  it('offers nothing where links are not offered', () => {
    assert.deepEqual(resolveOriginalRecordingMenuActions(undefined, 'x'), []);
  });

  it('offers one secondary Original recording action', () => {
    let opened = 0;
    const [action, ...rest] = resolveOriginalRecordingMenuActions(
      {
        onOpenOriginalRecording: () => {
          opened += 1;
        },
      },
      'track',
    );

    assert.equal(rest.length, 0);
    assert.equal(action?.id, 'track:original-recording');
    assert.equal(action?.label, 'Original recording');
    assert.equal(action?.tone, 'secondary');
    action?.onPress();
    assert.equal(opened, 1);
  });
});

describe('createOriginalRecordingMenuState', () => {
  let unsubscribe: (() => void) | undefined;

  afterEach(() => {
    unsubscribe?.();
  });

  it('asks the request channel to open the links for the track or loop', () => {
    const requests: SavedLibraryRequest[] = [];

    unsubscribe = subscribeToSavedItemRequests((request) => {
      requests.push(request);
    });

    createOriginalRecordingMenuState({
      id: 'loop-1',
      kind: 'loop',
    }).onOpenOriginalRecording();

    assert.deepEqual(requests, [
      { action: 'original-recording', id: 'loop-1', kind: 'loop' },
    ]);
  });
});
