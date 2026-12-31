import type { AgentTool } from './agent-tool';
import type { AgentLibrary } from './agent-tool-context';
import type { AgentItemKind } from './item-refs';
import { agentItemRefs } from './item-refs';
import { listSearchableItems } from './library-items';
import { resolveItems } from './resolve-items';
import { SAVE_TIMEOUT_MS, waitUntil } from './wait-until';
import type { PlaybackRef } from '../../library/selection/playback-expansion';

const ENTRY_KINDS: readonly AgentItemKind[] = ['track', 'loop', 'composite'];

export const PLAYLIST_ITEMS_SCHEMA = {
  type: 'array',
  minItems: 1,
  items: { type: 'string' },
  description:
    'Tracks, loops and composites in the order they should play: a ref from find_items, or the exact name, for each.',
};

/** The entries as the app's own playlist actions take them. */
export const resolveEntries = (
  library: AgentLibrary,
  wanted: readonly string[],
): PlaybackRef[] =>
  resolveItems(library, wanted, ENTRY_KINDS).flatMap(({ id, kind }) =>
    kind === 'playlist' ? [] : [{ entityId: id, kind }],
  );

type ReadContext = Parameters<ReturnType<AgentTool['prepare']>>[1];

/** The playlist as the Library shows it, once it has `itemCount` items. */
export const readSavedPlaylist = async (
  readContext: ReadContext,
  { id, itemCount }: { id: string; itemCount: number },
) => {
  await waitUntil(
    () =>
      readContext().library.playlists.find((playlist) => playlist.id === id)
        ?.items.length === itemCount,
    SAVE_TIMEOUT_MS,
  );

  const ref = agentItemRefs.refFor('playlist', id);

  return (
    listSearchableItems(readContext().library).find(
      ({ item }) => item.ref === ref,
    )?.item ?? { ref }
  );
};
