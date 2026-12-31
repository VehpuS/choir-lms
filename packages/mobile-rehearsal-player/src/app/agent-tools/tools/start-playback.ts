import { PLAY_BLOCKED_TITLE } from '../../library/playback/utils/saved-track-play-blocked';
import { SKIPPED_ITEMS_TITLE } from '../../library/playlists/utils/saved-playlist-skipped-items';
import { AgentToolError } from './agent-tool';
import type { AgentPlayback, AgentToolContext } from './agent-tool-context';
import { describePlayback } from './get-playback';
import { waitUntil } from './wait-until';

// A track from Drive downloads first. After this the answer says it is still
// loading, and the agent can look again with get_playback.
const LOAD_TIMEOUT_MS = 20_000;
/** The player reports `playing`, or a refusal, a moment after the load. */
const SETTLE_TIMEOUT_MS = 3000;

const PLAY_BLOCKED =
  'The browser starts sound only after the user has pressed “Play”. Ask them to press “Play” once in Choir LMS. After that you can start playback.';

export const isPlaying = ({ isIntroPlaying, playbackState }: AgentPlayback) =>
  playbackState === 'playing' || isIntroPlaying();

/**
 * Starts playback and answers once it plays, fails or takes long. `isWanted`
 * says whether what plays is what was asked for, since the item that was
 * playing goes on until the new one loads. A problem is told by its title
 * alone: the app shows the user the rest, which can name a Drive file.
 */
export const startPlayback = async ({
  isWanted,
  readContext,
  start,
}: {
  isWanted: (playback: AgentPlayback) => boolean;
  readContext: () => AgentToolContext;
  start: () => Promise<unknown>;
}) => {
  const earlierIssue = readContext().playback.issue;
  const readProblem = () => {
    const { issue } = readContext().playback;

    return issue === earlierIssue || issue?.title === SKIPPED_ITEMS_TITLE
      ? null
      : issue;
  };
  const hasStarted = () => {
    const { playback } = readContext();

    return !playback.isPreparing && isPlaying(playback) && isWanted(playback);
  };
  const isSettled = () => readProblem() !== null || hasStarted();
  let hasReturned = false;

  void start()
    .catch(() => undefined)
    .finally(() => {
      hasReturned = true;
    });

  await waitUntil(() => hasReturned || isSettled(), LOAD_TIMEOUT_MS);

  if (hasReturned) {
    await waitUntil(isSettled, SETTLE_TIMEOUT_MS);
  }

  const problem = readProblem();

  if (problem) {
    throw new AgentToolError(
      problem.title === PLAY_BLOCKED_TITLE
        ? PLAY_BLOCKED
        : `It did not play: ${problem.title}. Choir LMS shows the user what to do.`,
    );
  }

  return describePlayback(readContext().playback);
};
