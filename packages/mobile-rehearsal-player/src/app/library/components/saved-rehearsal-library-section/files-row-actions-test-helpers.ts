import {
  createDriveAudioSource,
  type LibrarySheetMusic,
  type NamedLoop,
  type Playlist,
} from '@org/audio-library-models';

import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';

export const SOURCE = createDriveAudioSource({
  availability: {
    status: 'available',
  },
  driveFileId: 'drive-file-1',
  durationMs: 245000,
  mimeType: 'audio/mpeg',
  name: 'Full Choir.mp3',
});

export const UNAVAILABLE_SOURCE = createDriveAudioSource({
  availability: {
    message: 'Reconnect Drive to restore this track.',
    reason: 'authorization-required',
    status: 'unavailable',
  },
  driveFileId: 'drive-file-2',
  durationMs: 245000,
  mimeType: 'audio/mpeg',
  name: 'Disconnected Choir.mp3',
});

export const LOOP: NamedLoop = {
  createdAt: '2026-07-01T00:00:00.000Z',
  endMs: 24000,
  id: 'loop-1',
  name: 'Verse entrance',
  ownerId: 'user-1',
  sourceId: SOURCE.id,
  sourceName: SOURCE.name,
  startMs: 12000,
  updatedAt: '2026-07-01T00:00:00.000Z',
};

export const PLAYLIST: Playlist = {
  createdAt: '2026-07-01T00:00:00.000Z',
  id: 'playlist-1',
  items: [],
  name: 'Evening Warmups',
  ownerId: 'user-1',
  updatedAt: '2026-07-01T00:00:00.000Z',
};

export const createBaseOptions = () => {
  const calls = {
    copies: [] as string[],
    deletions: [] as string[],
    folders: [] as string[],
    folderTags: [] as string[],
    loopBuilders: [] as string[],
    loopEdits: [] as string[],
    compositePlaylists: [] as string[],
    sheetMusicAttachments: [] as string[],
    sheetMusicRemovals: [] as string[],
    loopPlaylists: [] as string[],
    loopTags: [] as string[],
    moves: [] as string[],
    next: [] as string[],
    openInGoogleDrive: [] as string[],
    playlistAdds: [] as string[],
    playlistTags: [] as string[],
    reconnects: [] as string[],
    renames: [] as string[],
    loopRemovals: [] as string[],
    playlistRemovals: [] as string[],
    removals: [] as string[],
    trackLoopViews: [] as string[],
    showInAdd: [] as string[],
    sourcePlaylists: [] as string[],
    sourceTags: [] as string[],
    upNext: [] as string[],
  };

  return {
    calls,
    options: {
      canMutateLibrary: true,
      canMutateLoops: true,
      canMutatePlaylists: true,
      canQueueAsNext: true,
      canReconnectLibrarySource: true,
      getCompositeOfflineActions: () => [],
      getSheetMusicOfflineActions: () => [],
      hasLyricsFor: () => false,
      recordingCountFor: () => 0,
      isLoopBuilderPreparing: false,
      isLoopMutating: false,
      isPlaylistMutating: false,
      isSavedLibraryMutating: false,
      pendingLoopBuilderSourceId: null as string | null,
      pendingSourceLocationAction: null as {
        kind: 'open-in-google-drive' | 'show-in-add';
        sourceId: string;
      } | null,
      onCreateFileLinkCopy(row: LibraryFilesRow) {
        calls.copies.push(row.kind);
      },
      onDeleteFileNode(row: LibraryFilesRow) {
        calls.deletions.push(row.kind);
      },
      onMoveFileNode(row: LibraryFilesRow) {
        calls.moves.push(row.kind);
      },
      onOpenCompositePlaylistSelector(compositeId: string) {
        calls.compositePlaylists.push(compositeId);
      },
      onOpenFolder(folderId: string) {
        calls.folders.push(folderId);
      },
      onOpenFolderTagEditor(folderId: string) {
        calls.folderTags.push(folderId);
      },
      onEditLoop(loop: NamedLoop) {
        calls.loopEdits.push(loop.id);
      },
      onOpenLoopBuilder(sourceId: string) {
        calls.loopBuilders.push(sourceId);
      },
      onOpenLoopPlaylistSelector(loopId: string) {
        calls.loopPlaylists.push(loopId);
      },
      onOpenLoopTagEditor(loopId: string) {
        calls.loopTags.push(loopId);
      },
      onOpenSourceInGoogleDrive(sourceId: string) {
        calls.openInGoogleDrive.push(sourceId);
      },
      onOpenPlaylistAddItems(playlistId: string) {
        calls.playlistAdds.push(playlistId);
      },
      onOpenPlaylistTagEditor(playlistId: string) {
        calls.playlistTags.push(playlistId);
      },
      onOpenSourcePlaylistSelector(sourceId: string) {
        calls.sourcePlaylists.push(sourceId);
      },
      onOpenSourceTagEditor(sourceId: string) {
        calls.sourceTags.push(sourceId);
      },
      onQueuePlayableItemNext(playableItem: { kind: string }) {
        calls.next.push(playableItem.kind);
      },
      onQueuePlayableItemUpNext(playableItem: { kind: string }) {
        calls.upNext.push(playableItem.kind);
      },
      onReconnectLibrarySource(sourceId: string) {
        calls.reconnects.push(sourceId);
      },
      onRenameFileNode(row: LibraryFilesRow) {
        calls.renames.push(row.kind);
      },
      onRemoveLibrarySource(sourceId: string) {
        calls.removals.push(sourceId);
      },
      onRemoveLoop(loop: { id: string }) {
        calls.loopRemovals.push(loop.id);
      },
      onAddSheetMusicToTracks(sheetMusic: LibrarySheetMusic) {
        calls.sheetMusicAttachments.push(sheetMusic.id);
      },
      onRemoveSheetMusic(sheetMusic: LibrarySheetMusic) {
        calls.sheetMusicRemovals.push(sheetMusic.id);
      },
      onRemovePlaylist(playlistId: string) {
        calls.playlistRemovals.push(playlistId);
      },
      onViewTrackLoops(sourceId: string) {
        calls.trackLoopViews.push(sourceId);
      },
      onShowSourceInAdd(sourceId: string) {
        calls.showInAdd.push(sourceId);
      },
    },
  };
};
