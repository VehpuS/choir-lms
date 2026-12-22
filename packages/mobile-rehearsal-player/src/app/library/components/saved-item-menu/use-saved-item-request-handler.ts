import type { NamedLoop } from '@org/audio-library-models';
import { useEffect } from 'react';

import { useCompositeOwnerSources } from '../../composite/owner/use-composite-owner-sources';
import { requestLoopBuilder } from '../../loops/utils/loop-builder-request';
import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type { SavedRehearsalLibraryView } from '../../saved-rehearsal-library/detail-mode';
import {
  subscribeToSavedItemRequests,
  type SavedLibraryRequest,
} from './saved-item-requests';

type SavedItemRequestHandlers = {
  openLoopEditor: (loop: NamedLoop) => void;
  openLoopPlaylistSelector: (loopId: string) => void;
  openLoopTagEditor: (loop: NamedLoop) => void;
  openPlaylistAddItems: (playlistId: string) => void;
  openPlaylistTagEditor: (playlistId: string) => void;
  openSourcePlaylistSelector: (sourceId: string) => void;
  openSourceTagEditor: (source: DriveLibrarySource) => void;
  openTrackLoopView: (sourceId: string) => void;
  removeLoop: (loop: NamedLoop) => void;
  removePlaylist: (playlistId: string) => void;
  removeSource: (source: DriveLibrarySource) => void;
  savedLibrarySources: readonly DriveLibrarySource[];
  savedLoops: readonly NamedLoop[];
  setSelectedView: (view: SavedRehearsalLibraryView) => void;
};

// Runs the item actions that Recents, Up next and the playback sheet ask for
// (task 8.26) with the Library's own flows, so each opens the same sheet or
// confirmation it does from a Library row.
export const useSavedItemRequestHandler = (
  handlers: SavedItemRequestHandlers,
) => {
  // Make loop and View loops also open for a composite (by its id).
  const ownerSources = useCompositeOwnerSources(handlers.savedLibrarySources);

  useEffect(() => {
    return subscribeToSavedItemRequests((request: SavedLibraryRequest) => {
      if (request.kind === 'playlist') {
        if (request.action === 'playlist-add-items') {
          handlers.openPlaylistAddItems(request.id);
        } else if (request.action === 'playlist-edit-tags') {
          handlers.openPlaylistTagEditor(request.id);
        } else {
          handlers.removePlaylist(request.id);
        }

        return;
      }

      if (request.kind === 'loop') {
        const loop = handlers.savedLoops.find(({ id }) => id === request.id);

        if (!loop) {
          return;
        }

        if (request.action === 'add-to-playlist') {
          handlers.openLoopPlaylistSelector(loop.id);
        } else if (request.action === 'edit-loop') {
          handlers.openLoopEditor(loop);
        } else if (request.action === 'edit-tags') {
          handlers.openLoopTagEditor(loop);
        } else if (request.action === 'remove-from-library') {
          handlers.removeLoop(loop);
        }

        return;
      }

      const owner = ownerSources.find(({ id }) => id === request.id);

      if (owner && request.action === 'make-loop') {
        requestLoopBuilder({ sourceId: owner.id, startMs: 0 });
        return;
      }

      if (owner && request.action === 'view-track-loops') {
        handlers.setSelectedView('loops');
        handlers.openTrackLoopView(owner.id);
        return;
      }

      // Everything else is for tracks only, never a composite.
      const source = handlers.savedLibrarySources.find(
        ({ id }) => id === request.id,
      );

      if (!source) {
        return;
      }

      if (request.action === 'add-to-playlist') {
        handlers.openSourcePlaylistSelector(source.id);
      } else if (request.action === 'edit-tags') {
        handlers.openSourceTagEditor(source);
      } else if (request.action === 'remove-from-library') {
        handlers.removeSource(source);
      }
    });
  });
};
