import type { PlayableItem } from '@org/audio-library-models';

import { createEntityExpansionContext } from '../../library/selection/entity-selection';
import {
  expandSelectionForPlayback,
  type BulkSelectionItem,
  type PlaybackRef,
} from '../../library/selection/playback-expansion';
import { resolvePlaybackRefsToPlayableItems } from '../../library/selection/playback-items';
import {
  AgentToolError,
  readChoice,
  requireTexts,
  type AgentTool,
} from './agent-tool';
import type { AgentLibrary, AgentPlayback } from './agent-tool-context';
import { describePlayback } from './get-playback';
import type { AgentItemKind } from './item-refs';
import { resolveItems, type ResolvedItem } from './resolve-items';
import { isPlaying, startPlayback } from './start-playback';
import { waitUntil } from './wait-until';

const WHEN = ['now', 'next', 'last'] as const;
const PLAYABLE_KINDS: readonly AgentItemKind[] = [
  'track',
  'loop',
  'playlist',
  'composite',
];
const QUEUE_TIMEOUT_MS = 2000;

const toSelectionItem = ({ id, kind }: ResolvedItem): BulkSelectionItem =>
  kind === 'playlist'
    ? { key: id, kind, playlistId: id }
    : { entityId: id, key: id, kind };

const resolvePlayable = (library: AgentLibrary, refs: readonly PlaybackRef[]) =>
  resolvePlaybackRefsToPlayableItems(refs, {
    composites: library.composites,
    loops: library.loops,
    sources: library.ownerSources,
  });

/** What plays for the items asked for, in order; a playlist brings its own. */
const listPlayables = (library: AgentLibrary, items: ResolvedItem[]) => {
  const context = createEntityExpansionContext(library.playlists);
  const blocked = items.filter((item) => {
    const { refs } = expandSelectionForPlayback(
      [toSelectionItem(item)],
      context,
    );

    return resolvePlayable(library, refs).playableItems.length === 0;
  });

  if (blocked.length > 0) {
    throw new AgentToolError(
      `These cannot play now, because they are empty or their audio is not available: ${blocked
        .map(({ item }) => item.name)
        .join('; ')}. Nothing was done.`,
    );
  }

  return resolvePlayable(
    library,
    expandSelectionForPlayback(items.map(toSelectionItem), context).refs,
  );
};

const isSamePlayable = (
  active: PlayableItem | null,
  { loopId, sourceId }: PlayableItem,
) => active?.sourceId === sourceId && active.loopId === loopId;

/** Plays the way the app's own Play does for one item, a playlist or a list. */
const startNow = (
  { library, playback }: { library: AgentLibrary; playback: AgentPlayback },
  items: ResolvedItem[],
  playables: PlayableItem[],
) => {
  const [first] = playables;
  const playlist =
    items.length === 1
      ? library.playlists.find(({ id }) => id === items[0].id)
      : undefined;

  if (playlist) {
    return playback.togglePlaylistPlayback({
      loops: library.loops,
      mode: 'ordered',
      playlist,
      sources: library.ownerSources,
    });
  }

  if (playables.length > 1) {
    return playback.toggleItemQueuePlayback(playables);
  }

  // During its intro the app's Play would pause it.
  return isPlaying(playback) &&
    isSamePlayable(playback.activePlayableItem, first)
    ? Promise.resolve()
    : playback.playPlayableItem(first);
};

export const playItemsTool: AgentTool = {
  name: 'play_items',
  description:
    'Plays tracks, loops, playlists or composites from the library, in the order given: now, right after what is playing, or at the end of the queue. Playing now replaces the queue.',
  inputSchema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        minItems: 1,
        items: { type: 'string' },
        description: 'A ref from find_items, or the exact name, for each item.',
      },
      when: { type: 'string', enum: [...WHEN], default: 'now' },
    },
    required: ['items'],
  },
  permission: 'look',
  readOnly: false,
  prepare: (input) => {
    const wanted = requireTexts(input, 'items');
    const when = readChoice(input, 'when', WHEN) ?? 'now';

    return async ({ library, playback }, readContext) => {
      const items = resolveItems(library, wanted, PLAYABLE_KINDS);
      const { playableItems, unavailableCount } = listPlayables(library, items);
      const session = playback.activePlaylistSession;
      const leftOut =
        unavailableCount > 0 ? { leftOutCount: unavailableCount } : {};

      if (when !== 'now') {
        if (!playback.activePlayableItem) {
          throw new AgentToolError(
            'Nothing is loaded, so there is no queue to join. Use "when": "now".',
          );
        }

        if (when === 'next') {
          playback.queuePlayableItemsNext(playableItems);
        } else {
          playback.queuePlayableItemsUpNext(playableItems);
        }

        await waitUntil(
          () => readContext().playback.activePlaylistSession !== session,
          QUEUE_TIMEOUT_MS,
        );

        return { ...describePlayback(readContext().playback), ...leftOut };
      }

      const isSingle =
        playableItems.length === 1 && items[0].kind !== 'playlist';
      const answer = await startPlayback({
        isWanted: (current) =>
          isSamePlayable(current.activePlayableItem, playableItems[0]) &&
          (isSingle || current.activePlaylistSession !== session),
        readContext,
        start: () => startNow({ library, playback }, items, playableItems),
      });

      return { ...answer, ...leftOut };
    };
  },
};
