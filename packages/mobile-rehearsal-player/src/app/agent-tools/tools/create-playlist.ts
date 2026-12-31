import { buildPlaylistFromRefs } from '../../library/selection/bulk-playlist-actions';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../library/storage/local-library-storage';
import {
  AgentToolError,
  requireText,
  requireTexts,
  type AgentTool,
} from './agent-tool';
import { agentItemRefs } from './item-refs';
import { normalizeName } from './library-items';
import {
  PLAYLIST_ITEMS_SCHEMA,
  readSavedPlaylist,
  resolveEntries,
} from './playlist-items';

export const createPlaylistTool: AgentTool = {
  name: 'create_playlist',
  description: 'Saves a new playlist with items from the library.',
  inputSchema: {
    type: 'object',
    properties: { name: { type: 'string' }, items: PLAYLIST_ITEMS_SCHEMA },
    required: ['name', 'items'],
  },
  permission: 'add',
  readOnly: false,
  prepare: (input) => {
    const name = requireText(input, 'name');
    const wanted = requireTexts(input, 'items');

    return async ({ library }, readContext) => {
      const refs = resolveEntries(library, wanted);
      const taken = library.playlists.find(
        (playlist) => normalizeName(playlist.name) === normalizeName(name),
      );

      if (taken) {
        throw new AgentToolError(
          `There is already a playlist called "${taken.name}": ${agentItemRefs.refFor('playlist', taken.id)}. Add to it with add_to_playlist, or choose another name. Nothing was done.`,
        );
      }

      const { playlist } = buildPlaylistFromRefs({
        name,
        ownerId: LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
        refs,
        savedComposites: library.composites,
        savedLoops: library.loops,
        savedSources: library.sources,
      });

      if (!playlist || !(await library.createPlaylist(playlist))) {
        throw new AgentToolError(
          'Choir LMS could not save the playlist. Nothing was added.',
        );
      }

      return {
        created: await readSavedPlaylist(readContext, {
          id: playlist.id,
          itemCount: playlist.items.length,
        }),
      };
    };
  },
};
