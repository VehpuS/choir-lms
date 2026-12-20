import type { YouTubeEngineIssue } from '../engine/youtube-engine';

/** What the line under the player says, if anything. */
export const describeYouTubePlayerIssue = (
  issue: YouTubeEngineIssue | null,
): string | null => {
  if (!issue) {
    return null;
  }

  // Some browsers (Safari on iPhone above all) start a video with sound only
  // after a tap on the video itself; others take the app's own Play.
  if (issue.kind === 'tap-to-play') {
    return 'Your browser held the video back. Tap play, or the video, to start it.';
  }

  // 101 and 150: the owner does not allow playing it in other apps.
  return issue.errorCode === 101 || issue.errorCode === 150
    ? 'The owner of this video doesn’t allow it to play here.'
    : 'This video can’t be played. It may have been removed or made private.';
};
