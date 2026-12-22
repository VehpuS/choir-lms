import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../test-support/rendered-text';
import {
  YOUTUBE_VIDEO_SIZE_COPY,
  type YouTubeVideoSize,
} from '../../library/youtube/player/youtube-video-size';
import { YouTubeSectionView } from './youtube-section';

afterEach(cleanup);

describe('YouTubeSectionView', () => {
  it('says why there is no audio only, and offers the small video, off at first', () => {
    render(
      <YouTubeSectionView
        onVideoSizeChange={() => undefined}
        videoSize="large"
      />,
    );

    assert.ok(hasRenderedText(YOUTUBE_VIDEO_SIZE_COPY.body));
    assert.equal(
      screen.getByLabelText(YOUTUBE_VIDEO_SIZE_COPY.smallVideoLabel).props
        .checked,
      false,
    );
  });

  it('turns the small video on', () => {
    const changes: YouTubeVideoSize[] = [];

    render(
      <YouTubeSectionView
        onVideoSizeChange={(size) => changes.push(size)}
        videoSize="large"
      />,
    );
    fireEvent(
      screen.getByLabelText(YOUTUBE_VIDEO_SIZE_COPY.smallVideoLabel),
      'valueChange',
      true,
    );

    assert.deepEqual(changes, ['small']);
  });
});
