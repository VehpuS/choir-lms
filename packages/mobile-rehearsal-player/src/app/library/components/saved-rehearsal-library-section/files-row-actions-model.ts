import type {
  CompositeTrack,
  LibrarySheetMusic,
  NamedLoop,
  PlayableItem,
} from '@org/audio-library-models';

import type { OptionsMenuAction } from '../options-menu-sheet/model';

import type { RecordingsMenuTarget } from '../../recording/recordings-menu-count';
import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import type { PendingSourceLocationAction } from '../../saved-rehearsal-library/use-saved-source-original-location-actions';

export type FileLinkLibraryFilesRow = Extract<
  LibraryFilesRow,
  | { kind: 'composite' }
  | { kind: 'loop' }
  | { kind: 'playlist' }
  | { kind: 'sheet-music' }
  | { kind: 'track' }
>;

export type ResolveFilesRowMenuActionsBaseOptions = {
  canMutateLibrary: boolean;
  canMutateLoops: boolean;
  canMutatePlaylists: boolean;
  canQueueAsNext: boolean;
  canReconnectLibrarySource: boolean;
  /** The composite menu's `Keep all stems offline` rows; none where unsupported. */
  /** `Keep offline` for a saved score; empty where it cannot be kept. */
  getSheetMusicOfflineActions: (
    sheetMusic: LibrarySheetMusic,
  ) => OptionsMenuAction[];
  getCompositeOfflineActions: (
    composite: Pick<CompositeTrack, 'stems'>,
  ) => OptionsMenuAction[];
  hasLyricsFor: (sourceId: string) => boolean;
  recordingCountFor: (target: RecordingsMenuTarget) => number;
  isLoopBuilderPreparing: boolean;
  isLoopMutating: boolean;
  pendingLoopBuilderSourceId: string | null;
  isPlaylistMutating: boolean;
  isSavedLibraryMutating: boolean;
  onCreateFileLinkCopy: (row: FileLinkLibraryFilesRow) => void;
  onDeleteFileNode: (row: LibraryFilesRow) => void;
  onMoveFileNode: (row: LibraryFilesRow) => void;
  onOpenCompositePlaylistSelector: (compositeId: string) => void;
  onOpenFolder: (folderId: string) => void;
  onOpenFolderTagEditor: (folderId: string) => void;
  onEditLoop: (loop: NamedLoop) => void;
  onOpenLoopBuilder: (sourceId: string) => void;
  onOpenLoopPlaylistSelector: (loopId: string) => void;
  onOpenSourceInGoogleDrive: (sourceId: string) => void;
  onOpenSourcePlaylistSelector: (sourceId: string) => void;
  onOpenSourceTagEditor: (sourceId: string) => void;
  onOpenLoopTagEditor: (loopId: string) => void;
  onOpenPlaylistAddItems: (playlistId: string) => void;
  onOpenPlaylistTagEditor: (playlistId: string) => void;
  onQueuePlayableItemNext: (playableItem: PlayableItem) => void;
  onQueuePlayableItemUpNext: (playableItem: PlayableItem) => void;
  onReconnectLibrarySource: (sourceId: string) => void;
  onRenameFileNode: (row: LibraryFilesRow) => void;
  onRemoveLibrarySource: (sourceId: string) => void;
  onRemoveLoop: (loop: NamedLoop) => void;
  onRemovePlaylist: (playlistId: string) => void;
  onAddSheetMusicToTracks: (sheetMusic: LibrarySheetMusic) => void;
  /** `Save a copy with marks`; absent where no copy can be made. */
  onSaveSheetMusicCopy?: (sheetMusic: LibrarySheetMusic) => void;
  onRemoveSheetMusic: (sheetMusic: LibrarySheetMusic) => void;
  onShowSourceInAdd: (sourceId: string) => void;
  onViewTrackLoops: (sourceId: string) => void;
  pendingSourceLocationAction: PendingSourceLocationAction | null;
};
