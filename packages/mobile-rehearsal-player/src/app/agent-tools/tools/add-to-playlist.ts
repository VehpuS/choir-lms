import { appendRefsToPlaylist } from '../../library/selection/bulk-playlist-actions';
import {
  AgentToolError,
  requireText,
  requireTexts,
  type AgentTool,
} from './agent-tool';
import {
  PLAYLIST_ITEMS_SCHEMA,
  readSavedPlaylist,
  resolveEntries,
} from './playlist-items';
import { resolveItems } from './resolve-items';

export const addToPlaylistTool: AgentTool = {
  name: 'add_to_playlist',
  description:
    'Adds items from the library to the end of a playlist. An item that is already in it is added again.',
  inputSchema: {
    type: 'object',
    properties: {
      playlist: {
        type: 'string',
        description: "The playlist's ref, or its exact name.",
      },
      items: PLAYLIST_ITEMS_SCHEMA,
    },
    required: ['playlist', 'items'],
  },
  permission: 'add',
  readOnly: false,
  prepare: (input) => {
    const wantedPlaylist = requireText(input, 'playlist');
    const wanted = requireTexts(input, 'items');

    return async ({ library }, readContext) => {
      const [target] = resolveItems(library, [wantedPlaylist], ['playlist']);
      const refs = resolveEntries(library, wanted);
      const saved = library.playlists.find(({ id }) => id === target.id);
      const { playlist } = saved
        ? appendRefsToPlaylist({
            playlist: saved,
            refs,
            savedComposites: library.composites,
            savedLoops: library.loops,
            savedSources: library.sources,
          })
        : { playlist: null };

      if (!playlist || !(await library.updatePlaylist(playlist))) {
        throw new AgentToolError(
          'Choir LMS could not save the playlist. Nothing was added.',
        );
      }

      return {
        addedCount: refs.length,
        playlist: await readSavedPlaylist(readContext, {
          id: playlist.id,
          itemCount: playlist.items.length,
        }),
      };
    };
  },
};
