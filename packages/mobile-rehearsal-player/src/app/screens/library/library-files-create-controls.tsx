import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Playlist } from '@org/audio-library-models';
import { SurfaceIconButton } from '../../components/surface-icon-button';
import { OptionsMenuSheet } from '../../library/components/options-menu-sheet';
import { subscribeToFilesCreateMenuRequests } from '../../library/components/saved-rehearsal-library-section/files-create-menu-request';
import { LibraryFilesFolderCreateDialog } from '../../library/components/saved-rehearsal-library-section/library-files-folder-create-dialog';
import {
  createLibraryFilesSuccessFeedback,
  type LibraryFilesSuccessFeedback,
} from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback';
import { SavedPlaylistCreateDialog } from '../../library/playlists/components/saved-playlist-create-dialog';
import {
  buildSavedPlaylist,
  type PlaylistDraftIssue,
  type SavedPlaylistIssue,
} from '../../library/playlists/utils/saved-playlist-view-model';
import type { LibraryFilesIssue } from '../../library/saved-rehearsal-library/library-files-operation-helpers';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../library/storage/local-library-storage';
import { createPlaylistWithFilesLocation } from '../../library/saved-rehearsal-library/library-files-playlist-create';
import { CAN_ADD_DEVICE_TRACKS } from '../../library/device-tracks/choose-device-track';
import { requestDeviceTrackAdd } from '../../library/device-tracks/device-track-requests';
import { CAN_PLAY_YOUTUBE } from '../../library/youtube/player/youtube-iframe-api';
import { requestLibrarySheetMusic } from '../../library/sheet-music/saved/library-sheet-music-requests';
import { requestYouTubeTrackAdd } from '../../library/youtube/add/youtube-track-requests';

type LibraryFilesCreateControlsProps = {
  createPlaylist: (playlist: Playlist) => Promise<Playlist | null>;
  files: UseLibraryFilesResult;
  isVisible: boolean;
  onPlaylistCreateDialogVisibilityChange?: (isVisible: boolean) => void;
  onRequestAddDestination: () => void;
  onShowSuccessFeedback: (feedback: LibraryFilesSuccessFeedback) => void;
  playlistIssue: SavedPlaylistIssue | null;
};

export const LibraryFilesCreateControls = ({
  createPlaylist,
  files,
  isVisible,
  onPlaylistCreateDialogVisibilityChange,
  onRequestAddDestination,
  onShowSuccessFeedback,
  playlistIssue,
}: LibraryFilesCreateControlsProps) => {
  const [filesCreateIssue, setFilesCreateIssue] =
    useState<LibraryFilesIssue | null>(null);
  const [filesFolderDraftName, setFilesFolderDraftName] = useState('');
  const [filesPlaylistDraftIssue, setFilesPlaylistDraftIssue] =
    useState<PlaylistDraftIssue | null>(null);
  const [filesPlaylistDraftName, setFilesPlaylistDraftName] = useState('');
  const [isFilesCreateMenuVisible, setIsFilesCreateMenuVisible] =
    useState(false);
  const [isFilesFolderDialogVisible, setIsFilesFolderDialogVisible] =
    useState(false);
  const [isFilesFolderMutating, setIsFilesFolderMutating] = useState(false);
  const [isFilesPlaylistDialogVisible, setIsFilesPlaylistDialogVisible] =
    useState(false);
  const [isFilesPlaylistMutating, setIsFilesPlaylistMutating] = useState(false);
  const filesFolderLabel = files.explorer?.currentFolder.name ?? 'Files';

  // The folder's empty state asks for this same menu (task 8.94).
  useEffect(() => {
    return subscribeToFilesCreateMenuRequests(() => {
      setIsFilesCreateMenuVisible(true);
    });
  }, []);

  useEffect(() => {
    onPlaylistCreateDialogVisibilityChange?.(isFilesPlaylistDialogVisible);
  }, [isFilesPlaylistDialogVisible, onPlaylistCreateDialogVisibilityChange]);

  const handleSubmitFilesFolder = useCallback(
    (suggestedName?: string) => {
      const folderName = (suggestedName ?? filesFolderDraftName).trim();

      if (!folderName) {
        setFilesCreateIssue({
          message: 'Enter a folder name.',
          title: 'Folder name required',
        });
        return;
      }

      setIsFilesFolderMutating(true);

      void (async () => {
        const result = await files.createFolder(folderName);

        setIsFilesFolderMutating(false);

        if (!result.didComplete) {
          setFilesCreateIssue(
            result.issue ?? {
              message:
                'The current library files folder could not be created right now.',
              title: 'Could not create folder',
            },
          );
          files.clearIssue();
          return;
        }

        files.clearIssue();
        setFilesCreateIssue(null);
        setFilesFolderDraftName('');
        setIsFilesFolderDialogVisible(false);
        onShowSuccessFeedback(
          createLibraryFilesSuccessFeedback({
            message: `${folderName} was created in ${filesFolderLabel}.`,
            title: 'Folder created',
          }),
        );
      })();
    },
    [files, filesFolderDraftName, filesFolderLabel, onShowSuccessFeedback],
  );

  const handleSubmitFilesPlaylist = useCallback(() => {
    const buildResult = buildSavedPlaylist({
      name: filesPlaylistDraftName,
      ownerId: LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
    });

    if (buildResult.issue || !buildResult.playlist) {
      setFilesPlaylistDraftIssue(buildResult.issue);
      return;
    }

    setIsFilesPlaylistMutating(true);

    void (async () => {
      const createdPlaylist = await createPlaylistWithFilesLocation({
        createPlaylist,
        files,
        playlist: buildResult.playlist,
      });

      if (!createdPlaylist) {
        setFilesPlaylistDraftIssue(
          playlistIssue ?? {
            message:
              'The library files playlist could not be created right now.',
            title: 'Could not create playlist',
          },
        );
        setIsFilesPlaylistMutating(false);
        return;
      }

      setIsFilesPlaylistMutating(false);
      setFilesPlaylistDraftIssue(null);
      setFilesPlaylistDraftName('');
      setIsFilesPlaylistDialogVisible(false);
      onShowSuccessFeedback(
        createLibraryFilesSuccessFeedback({
          message: `${createdPlaylist.name} was created in ${filesFolderLabel}.`,
          title: 'Playlist created',
        }),
      );
    })();
  }, [createPlaylist, files, filesPlaylistDraftName, playlistIssue]);

  const filesCreateActions = [
    {
      id: 'create-folder',
      label: 'Create folder',
      onPress: () => {
        setIsFilesCreateMenuVisible(false);
        setFilesCreateIssue(null);
        setIsFilesFolderDialogVisible(true);
      },
      tone: 'primary' as const,
    },
    {
      id: 'add-sheet-music',
      label: 'Add sheet music',
      onPress: () => {
        setIsFilesCreateMenuVisible(false);
        requestLibrarySheetMusic({
          folderId:
            files.explorer?.currentFolder.id ?? files.rootFolderId ?? undefined,
          folderName: filesFolderLabel,
          kind: 'add',
          onSaved: (note) =>
            onShowSuccessFeedback(createLibraryFilesSuccessFeedback(note)),
        });
      },
      tone: 'secondary' as const,
    },
    {
      id: 'add-tracks-from-drive',
      label: 'Add tracks from Drive',
      onPress: () => {
        const folderId = files.explorer?.currentFolder.id ?? null;

        setIsFilesCreateMenuVisible(false);
        files.stageDriveImportForCurrentFolder();
        onShowSuccessFeedback(
          createLibraryFilesSuccessFeedback({
            action: folderId
              ? {
                  folderId,
                  label: 'View in folder',
                }
              : undefined,
            message: `Tracks added from Drive will be saved to ${filesFolderLabel}.`,
            title: 'Files destination set',
          }),
        );
        onRequestAddDestination();
      },
      tone: 'secondary' as const,
    },
    // The browser's file chooser is the only way to read a device file today.
    ...(CAN_ADD_DEVICE_TRACKS
      ? [
          {
            id: 'add-from-device',
            label: 'Add from this device',
            onPress: () => {
              const folderId =
                files.explorer?.currentFolder.id ?? files.rootFolderId;

              setIsFilesCreateMenuVisible(false);

              if (folderId) {
                requestDeviceTrackAdd({
                  folderId,
                  folderName: filesFolderLabel,
                });
              }
            },
            tone: 'secondary' as const,
          },
        ]
      : []),
    // YouTube's player runs only in the web app for now.
    ...(CAN_PLAY_YOUTUBE
      ? [
          {
            id: 'add-from-youtube',
            label: 'Add from YouTube',
            onPress: () => {
              const folderId =
                files.explorer?.currentFolder.id ?? files.rootFolderId;

              setIsFilesCreateMenuVisible(false);

              if (folderId) {
                requestYouTubeTrackAdd({
                  folderId,
                  folderName: filesFolderLabel,
                });
              }
            },
            tone: 'secondary' as const,
          },
        ]
      : []),
    {
      id: 'create-playlist',
      label: 'Create playlist',
      onPress: () => {
        setIsFilesCreateMenuVisible(false);
        setFilesPlaylistDraftIssue(null);
        setIsFilesPlaylistDialogVisible(true);
      },
      tone: 'secondary' as const,
    },
  ];

  return (
    <>
      {isVisible ? (
        <View pointerEvents="box-none" style={styles.filesCreateDock}>
          <SurfaceIconButton
            accessibilityLabel={`Create in ${filesFolderLabel}`}
            icon="plus"
            onPress={() => {
              setIsFilesCreateMenuVisible(true);
            }}
            size={24}
            style={styles.filesCreateButton}
            tone="primary"
          />
        </View>
      ) : null}
      <OptionsMenuSheet
        actions={filesCreateActions}
        isVisible={isFilesCreateMenuVisible}
        onClose={() => {
          setIsFilesCreateMenuVisible(false);
        }}
        title={`Create in ${filesFolderLabel}`}
      />
      <LibraryFilesFolderCreateDialog
        isMutating={isFilesFolderMutating}
        isVisible={isFilesFolderDialogVisible}
        issue={filesCreateIssue}
        onCancel={() => {
          setFilesCreateIssue(null);
          setFilesFolderDraftName('');
          setIsFilesFolderDialogVisible(false);
        }}
        onChange={(value) => {
          setFilesCreateIssue(null);
          setFilesFolderDraftName(value);
        }}
        onRecoverSuggestedName={handleSubmitFilesFolder}
        onSubmit={() => {
          handleSubmitFilesFolder();
        }}
        value={filesFolderDraftName}
      />
      <SavedPlaylistCreateDialog
        destinationFolderName={filesFolderLabel}
        isMutating={isFilesPlaylistMutating}
        isVisible={isFilesPlaylistDialogVisible}
        issue={filesPlaylistDraftIssue}
        onCancel={() => {
          setFilesPlaylistDraftIssue(null);
          setFilesPlaylistDraftName('');
          setIsFilesPlaylistDialogVisible(false);
        }}
        onChange={(value) => {
          setFilesPlaylistDraftIssue(null);
          setFilesPlaylistDraftName(value);
        }}
        onSubmit={handleSubmitFilesPlaylist}
        value={filesPlaylistDraftName}
      />
    </>
  );
};

const styles = StyleSheet.create({
  filesCreateButton: {
    width: 58,
    height: 58,
  },
  filesCreateDock: {
    position: 'absolute',
    right: 18,
    bottom: 10,
    zIndex: 15,
  },
});
