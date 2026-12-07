import type { NamedLoop, Playlist } from '@org/audio-library-models';
import type { RehearsalLibraryTagUsage } from '@org/audio-library-runtime';
import { useEffect, useMemo, useState } from 'react';

import type { DriveSessionMenuController } from '../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import type { DriveLibrarySource } from '../../library/drive/utils/drive-library-view-model';
import { isTransientQueueSession } from '../../library/playlists/utils/playlist-playback-queue-state';
import type { useSavedTrackPlayback } from '../../library/playback/hooks/use-saved-track-playback';

import type {
  RecentPlaylistRehearsalItem,
  RecentRehearsalItem,
} from './history';
import { RecentsScreen } from './index';
import {
  filterRecentsToExistingPlaylists,
  resolvePlaylistResumeEntryId,
  resolveRecentPlaylistItems,
} from './recent-playlist';
import {
  excludeCurrentRecents,
  isRecentRowPlaying,
  type RecentRowKey,
} from './row-model';

type AppRouterRecentsPlayback = Pick<
  ReturnType<typeof useSavedTrackPlayback>,
  | 'activePlayableItem'
  | 'activePlaylistSession'
  | 'playPlayableItem'
  | 'playbackState'
  | 'queuePlayableItemNext'
  | 'queuePlayableItemUpNext'
  | 'queuePlayableItemsUpNext'
  | 'togglePlaylistPlayback'
>;

type AppRouterRecentsScreenProps = {
  authorization: DriveSessionMenuController;
  libraryTagUsage: RehearsalLibraryTagUsage[];
  onRequestLibraryDestination: () => void;
  /** Opens a saved playlist's own page in the Library. */
  onRequestPlaylistDetail: (playlistId: string) => void;
  onSelectTag: (tag: string) => void;
  onViewAllTags: () => void;
  playback: AppRouterRecentsPlayback;
  recentRehearsalHistory: RecentRehearsalItem[];
  savedLoopIds: Set<string>;
  savedLoops: NamedLoop[];
  savedPlaylists: Playlist[];
  savedSourceIds: Set<string>;
  savedSources: DriveLibrarySource[];
  savedTrackCount: number;
};

export const AppRouterRecentsScreen = ({
  authorization,
  libraryTagUsage,
  onRequestLibraryDestination,
  onRequestPlaylistDetail,
  onSelectTag,
  onViewAllTags,
  playback,
  recentRehearsalHistory,
  savedLoopIds,
  savedLoops,
  savedPlaylists,
  savedSourceIds,
  savedSources,
  savedTrackCount,
}: AppRouterRecentsScreenProps) => {
  const activePlaylistId = isTransientQueueSession(
    playback.activePlaylistSession,
  )
    ? null
    : (playback.activePlaylistSession?.playlistId ?? null);
  const activePlayableItemId = playback.activePlayableItem?.id ?? null;
  // The row the user resumed from this list stays listed while it is current.
  const [resumedRow, setResumedRow] = useState<RecentRowKey | null>(null);

  // Playing something else ends the pin, so that row follows the usual rule.
  // Only a change of what is current is checked, because right after the press
  // the player still reports the previous item.
  useEffect(() => {
    setResumedRow((current) => {
      const resumed = recentRehearsalHistory.find(
        (item) => item.kind === current?.kind && item.id === current.id,
      );

      return resumed &&
        isRecentRowPlaying({
          activePlayableItemId,
          activePlaylistId,
          isPlaybackActive: activePlayableItemId !== null,
          recentRehearsal: resumed,
        })
        ? current
        : null;
    });
    // Deliberately not re-run when the history changes.
  }, [activePlayableItemId, activePlaylistId]);

  // A playlist that was deleted leaves a stale row; hide it (it ages out). The
  // item that is current in the player is not listed either: the mini-player
  // already shows it, and it joins Recents once it is no longer current, for
  // example after the app is reopened.
  const visibleHistory = useMemo(() => {
    const existing = filterRecentsToExistingPlaylists(
      recentRehearsalHistory,
      savedPlaylists,
    );

    return excludeCurrentRecents(existing, {
      activePlayableItemId,
      activePlaylistId,
      resumedRow,
    });
  }, [
    activePlayableItemId,
    activePlaylistId,
    recentRehearsalHistory,
    resumedRow,
    savedPlaylists,
  ]);

  const findLibraryForPlaylist = (
    recentPlaylist: RecentPlaylistRehearsalItem,
  ) => {
    const playlist = savedPlaylists.find(({ id }) => id === recentPlaylist.id);

    return playlist
      ? { loops: savedLoops, playlist, sources: savedSources }
      : null;
  };

  return (
    <RecentsScreen
      activePlayableItemId={activePlayableItemId}
      activePlaylistId={activePlaylistId}
      authorization={authorization}
      canQueueAsNext={playback.activePlayableItem !== null}
      isPlaybackActive={playback.playbackState === 'playing'}
      isRecentItemInLibrary={(recentRehearsal) => {
        if (recentRehearsal.kind === 'playlist') {
          return savedPlaylists.some(({ id }) => id === recentRehearsal.id);
        }

        if (recentRehearsal.playableItem.kind === 'loop') {
          if (!recentRehearsal.playableItem.loopId) {
            return false;
          }

          return savedLoopIds.has(recentRehearsal.playableItem.loopId);
        }

        return savedSourceIds.has(recentRehearsal.playableItem.sourceId);
      }}
      libraryTagUsage={libraryTagUsage}
      recentRehearsalHistory={visibleHistory}
      onQueueRecentPlaybackNext={(recentRehearsal) => {
        if (recentRehearsal.kind !== 'playlist') {
          playback.queuePlayableItemNext(recentRehearsal.playableItem);
        }
      }}
      onQueueRecentPlaybackUpNext={(recentRehearsal) => {
        if (recentRehearsal.kind !== 'playlist') {
          playback.queuePlayableItemUpNext(recentRehearsal.playableItem);
        }
      }}
      onQueueRecentPlaylist={(recentPlaylist) => {
        const library = findLibraryForPlaylist(recentPlaylist);

        if (library) {
          // Items that cannot be resolved are skipped, as in playlist playback.
          playback.queuePlayableItemsUpNext(
            resolveRecentPlaylistItems(library),
          );
        }
      }}
      onResumeRecentPlayback={(recentRehearsal) => {
        setResumedRow({ id: recentRehearsal.id, kind: recentRehearsal.kind });

        if (recentRehearsal.kind !== 'playlist') {
          void playback.playPlayableItem(recentRehearsal.playableItem);
          return;
        }

        const library = findLibraryForPlaylist(recentRehearsal);

        if (!library) {
          return;
        }

        // Plays as a playlist session, at the last track when it still plays,
        // with the shuffle and repeat state it was last played with.
        void playback.togglePlaylistPlayback({
          ...library,
          mode: recentRehearsal.queueMode,
          repeatMode: recentRehearsal.repeatMode,
          startEntryId: resolvePlaylistResumeEntryId(recentRehearsal, library),
        });
      }}
      onSelectRecentShortcutTag={onSelectTag}
      onViewAllTags={onViewAllTags}
      onViewRecentInLibrary={(recentRehearsal) => {
        if (recentRehearsal.kind === 'playlist') {
          onRequestPlaylistDetail(recentRehearsal.id);
          return;
        }

        onRequestLibraryDestination();
      }}
      savedTrackCount={savedTrackCount}
    />
  );
};
