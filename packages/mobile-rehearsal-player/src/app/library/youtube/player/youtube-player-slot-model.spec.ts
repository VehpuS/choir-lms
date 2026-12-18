import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeYouTubePlayerIssue } from './youtube-player-slot-model';

describe('describeYouTubePlayerIssue', () => {
  it('says nothing without an issue and asks for a tap when blocked', () => {
    assert.equal(describeYouTubePlayerIssue(null), null);
    assert.equal(
      describeYouTubePlayerIssue({ kind: 'tap-to-play' }),
      'Tap play to continue',
    );
  });

  it('tells a video that may not be embedded from one that is gone', () => {
    assert.match(
      describeYouTubePlayerIssue({ kind: 'unavailable', errorCode: 150 }) ?? '',
      /doesn’t allow it to play here/,
    );
    assert.match(
      describeYouTubePlayerIssue({ kind: 'unavailable', errorCode: 100 }) ?? '',
      /removed or made private/,
    );
  });
});
