import type { PlayableItem } from '@org/audio-library-models';

import type { AgentPlayback } from './agent-tool-context';
import type { AgentTool } from './agent-tool';
import { agentItemRefs } from './item-refs';
import { toSeconds } from './library-items';

const MAX_UPCOMING_ITEMS = 20;
const MS_PER_SECOND = 1000;

const describePlayable = (playable: PlayableItem) => {
  const { kind, loopId, recordingId, sourceId, title } = playable;
  const id = kind === 'loop' ? loopId : sourceId;

  return {
    // An unsaved loop preview has no loop, and a recording is not in find_items.
    ...(id && !recordingId ? { ref: agentItemRefs.refFor(kind, id) } : {}),
    kind: recordingId ? 'recording' : kind,
    name: title,
  };
};

const describeState = ({
  isIntroPlaying,
  isPreparing,
  playbackState,
}: AgentPlayback) => {
  if (isIntroPlaying()) {
    return 'playing its intro';
  }

  return isPreparing ? 'loading' : (playbackState ?? 'ready');
};

const describeQueue = ({
  currentIndex,
  playlistName,
  queue,
}: NonNullable<AgentPlayback['activePlaylistSession']>) => {
  const upcoming = queue.items.slice(currentIndex + 1);

  return {
    name: playlistName,
    position: Math.min(currentIndex + 1, queue.items.length),
    itemCount: queue.items.length,
    shuffled: queue.mode === 'shuffle',
    repeat: queue.repeatMode,
    next: upcoming.slice(0, MAX_UPCOMING_ITEMS).map(describePlayable),
  };
};

/** What the playback screen shows, for every tool that plays. */
export const describePlayback = (playback: AgentPlayback) => {
  const { activePlayableItem: active, activePlaylistSession: session } =
    playback;

  if (!active) {
    return { state: 'nothing loaded' };
  }

  const { endMs, startMs } = active.range;
  const lastMs = endMs ?? active.source.durationMs;
  const positionMs = playback.progress.position * MS_PER_SECOND - startMs;
  const { pitchSemitones, speedMultiplier } = playback.shaping.effective;

  return {
    state: describeState(playback),
    item: describePlayable(active),
    // From the item's own start, as the playback screen counts it.
    positionSeconds: toSeconds(
      Math.min(Math.max(0, positionMs), (lastMs ?? Infinity) - startMs),
    ),
    ...(lastMs === undefined
      ? {}
      : { lengthSeconds: toSeconds(lastMs - startMs) }),
    speed: speedMultiplier,
    pitchSemitones,
    ...(session ? { queue: describeQueue(session) } : {}),
  };
};

export const getPlaybackTool: AgentTool = {
  name: 'get_playback',
  description:
    'Says what Choir LMS is playing or has loaded: the item, the position, the speed and pitch, and what comes next in the queue.',
  inputSchema: { type: 'object', properties: {} },
  permission: 'look',
  readOnly: true,
  prepare:
    () =>
    ({ playback }) =>
      describePlayback(playback),
};
