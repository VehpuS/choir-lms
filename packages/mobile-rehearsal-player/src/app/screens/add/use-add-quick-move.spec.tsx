import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RehearsalLibraryFileLinkNode } from '@org/audio-library-models';

import { findTrackFileLink } from './use-add-quick-move';

const link = (
  entityKind: RehearsalLibraryFileLinkNode['entityKind'],
  entityId: string,
): RehearsalLibraryFileLinkNode => ({
  entityId,
  entityKind,
  id: `file-link:${entityKind}:${entityId}`,
  parentFolderId: 'folder:library-root',
});

describe('findTrackFileLink', () => {
  it("finds the track's own link, not a loop or composite with the same id", () => {
    const fileLinks = [
      link('loop', 'track-1'),
      link('track', 'track-1'),
      link('track', 'track-2'),
    ];

    assert.equal(
      findTrackFileLink(fileLinks, 'track-1')?.id,
      'file-link:track:track-1',
    );
  });

  it('is empty while the tree has not caught up with the save', () => {
    assert.equal(findTrackFileLink([link('track', 'other')], 'track-1'), null);
  });
});
