import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeYouTubePlayerIssue } from './youtube-player-slot-model';

describe('describeYouTubePlayerIssue', () => {
  it('says nothing without an issue and asks for a tap when blocked', () => {
    assert.equal(describeYouTubePlayerIssue(null), null);
    assert.equal(
      describeYouTubePlayerIssue({ kind: 'tap-to-play' }),
      'Your browser held the video back. Tap play, or the video, to start it.',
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
