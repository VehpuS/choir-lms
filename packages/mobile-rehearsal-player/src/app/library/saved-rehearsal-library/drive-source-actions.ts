import type { DriveDiscoveredAudioSource } from '@org/google-drive';

import { resolveDriveSourceActions } from '../drive/utils/drive-search-preview-actions';
import type { useSavedTrackPlayback } from '../playback/hooks/use-saved-track-playback';
import { saveDiscoveredDriveSource } from './save-discovered-drive-source';
import type { UseLibraryFilesResult } from './use-library-files';
import type { useSavedRehearsalLibrary } from './use-saved-rehearsal-library';

type DriveSourceActionsContext = {
  libraryFiles: Pick<
    UseLibraryFilesResult,
    | 'consumePendingDriveImportFolderId'
    | 'getPendingDriveImportFolderId'
    | 'rootFolderId'
  >;
  onOpenInGoogleDrive: (source: DriveDiscoveredAudioSource) => void;
  onRemoveSource: (source: DriveDiscoveredAudioSource) => void;
  onSaveSourceTo: (source: DriveDiscoveredAudioSource) => void;
  playback: Pick<
    ReturnType<typeof useSavedTrackPlayback>,
    | 'activePlayableItem'
    | 'isPreparing'
    | 'playbackState'
    | 'toggleSourcePlayback'
  >;
  savedLibrary: Pick<
    ReturnType<typeof useSavedRehearsalLibrary>,
    'canMutateLibrary' | 'isLoading' | 'pendingSourceId' | 'saveSource'
  >;
  savedSourceIds: ReadonlySet<string>;
};

/**
 * The actions of one Add row: preview, Save (into the Files folder Add was
 * opened from), `Save to…`, remove and open in Google Drive.
 */
export const createDriveSourceActions =
  ({
    libraryFiles,
    onOpenInGoogleDrive,
    onRemoveSource,
    onSaveSourceTo,
    playback,
    savedLibrary,
    savedSourceIds,
  }: DriveSourceActionsContext) =>
  (source: DriveDiscoveredAudioSource) =>
    resolveDriveSourceActions({
      activePlayableItem: playback.activePlayableItem,
      canMutateLibrary: savedLibrary.canMutateLibrary,
      isLibraryLoading: savedLibrary.isLoading,
      isLibraryMutating: savedLibrary.pendingSourceId !== null,
      isPreparingPlayback: playback.isPreparing,
      isSaved: savedSourceIds.has(source.id),
      isSavePending: savedLibrary.pendingSourceId === source.id,
      onOpenInGoogleDrive: () => onOpenInGoogleDrive(source),
      onPreviewPlayback: () => {
        void playback.toggleSourcePlayback(source);
      },
      onRemoveSource: () => onRemoveSource(source),
      onSaveSource: () => {
        void saveDiscoveredDriveSource({
          consumePendingFolderId:
            libraryFiles.consumePendingDriveImportFolderId,
          getPendingFolderId: libraryFiles.getPendingDriveImportFolderId,
          rootFolderId: libraryFiles.rootFolderId,
          saveSource: savedLibrary.saveSource,
          source,
        });
      },
      onSaveSourceTo: () => onSaveSourceTo(source),
      playbackState: playback.playbackState,
      source,
    });
