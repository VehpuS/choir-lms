import type {
  SheetMusicAddition,
  SheetMusicSource,
} from '@org/audio-library-models';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text } from 'react-native';

import type { useGoogleDriveAuthorization } from '../../../auth/google-drive/hooks/use-authorization';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { FolderPickerSheet } from '../../components/folder-browser';
import { useLibraryFolderPickerSource } from '../../components/saved-rehearsal-library-section/use-library-folder-picker-source';
import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import { DriveSheetMusicPickerSheet } from '../drive-picker/drive-sheet-music-picker-sheet';
import {
  createDriveAddition,
  createUploadedAddition,
} from '../drive-picker/model';
import { AddSheetMusicPanel } from '../manager/add-sheet-music-panel';
import { describeAlreadyInLibrary } from '../manager/model';
import { SaveToDriveSheet } from '../save-to-drive/save-to-drive-sheet';
import { releaseUnsavedSheetMusic } from '../../offline/offline-actions';
import { runSheetMusicOfflineRequest } from './sheet-music-offline';
import {
  describeCopyNote,
  describeSaveDestination,
  toSavedNote,
} from './library-sheet-music-copy';
import {
  subscribeToLibrarySheetMusicRequests,
  type LibrarySheetMusicRequest,
} from './library-sheet-music-requests';
import {
  getSavedSheetMusicStore,
  useSavedSheetMusic,
} from './saved-sheet-music-store-instance';

/** The requests that open a sheet; keeping a score offline opens none. */
type SaveRequest = Extract<LibrarySheetMusicRequest, { kind: 'add' | 'copy' }>;

type LibrarySheetMusicHostProps = {
  authorization: Pick<
    ReturnType<typeof useGoogleDriveAuthorization>,
    'authState' | 'hasWriteAccess' | 'isBusy' | 'startAuthorization'
  >;
  files: UseLibraryFilesResult;
};

// The browser's file chooser is the only way to read a device file today.
const CAN_ADD_FROM_DEVICE = Platform.OS === 'web';
const NO_SUGGESTION = { artist: '', title: '' };
const COPY_FAILED_ISSUE = {
  message: 'The sheet music could not be saved to your library. Try again.',
  title: 'Not copied',
};

/**
 * Saves sheet music to the library when a surface asks for it: `Copy to
 * library` picks a folder for a track's or composite's link, and `Add sheet
 * music` takes a Drive file, a file from this device or a web link. Both save
 * the library's own record, apart from any track (sheet-music-library 2-4).
 */
export const LibrarySheetMusicHost = ({
  authorization,
  files,
}: LibrarySheetMusicHostProps) => {
  const [request, setRequest] = useState<SaveRequest | null>(null);
  const [step, setStep] = useState<'choices' | 'device' | 'drive'>('choices');
  const { foldersById, source: folders } = useLibraryFolderPickerSource(files);
  const savedSheetMusic = useSavedSheetMusic();
  const savedSources = savedSheetMusic.map(({ source }) => source);
  const getAccessToken = useRef(() => authorization.authState.accessToken);

  getAccessToken.current = () => authorization.authState.accessToken;

  useEffect(
    () =>
      subscribeToLibrarySheetMusicRequests((next) => {
        if (next.kind === 'add' || next.kind === 'copy') {
          setStep('choices');
          setRequest(next);
          return;
        }

        void runSheetMusicOfflineRequest(next, getAccessToken.current());
      }),
    [],
  );

  // A kept file goes with the saved score it was kept for, however that left.
  useEffect(() => {
    if (getSavedSheetMusicStore().hasLoaded()) {
      void releaseUnsavedSheetMusic(savedSheetMusic.map(({ id }) => id)).catch(
        () => undefined,
      );
    }
  }, [savedSheetMusic]);

  const close = () => setRequest(null);

  if (request?.kind === 'copy') {
    const copy = async (
      source: SheetMusicSource,
      folder: { id: string; name: string },
    ) => {
      const result = await getSavedSheetMusicStore()
        .copy(source, folder.id)
        .catch(() => ({ status: 'failed' as const }));

      if (result.status !== 'failed') {
        request.onNote?.(toSavedNote(result, folder));
      }

      return result.status !== 'failed';
    };

    return folders ? (
      <FolderPickerSheet
        eyebrow={`Copy “${request.source.label}”`}
        folderExists={(folderId) => foldersById.has(folderId)}
        footerNote={describeCopyNote(request.ownerName)}
        isVisible
        onChoose={async (folder) =>
          (await copy(request.source, folder))
            ? { status: 'done' }
            : { issue: COPY_FAILED_ISSUE, status: 'issue' }
        }
        onClose={close}
        recentPurpose="library-move"
        rootEyebrow="Library"
        searchEverywhereLabel="the whole library"
        source={folders}
        title="Copy to library"
        verb="Copy"
      />
    ) : null;
  }

  if (!request) {
    return null;
  }

  /** Saves the chosen file or link and closes; false when nothing was saved. */
  const add = async (addition: SheetMusicAddition): Promise<boolean> => {
    const result = await getSavedSheetMusicStore()
      .add(addition, request.folderId)
      .catch(() => ({ status: 'failed' as const }));

    if (result.status === 'failed') {
      return false;
    }

    request.onNote?.(
      toSavedNote(result, { id: request.folderId, name: request.folderName }),
    );
    close();

    return true;
  };
  const openExternal = (url: string) => {
    void Linking.openURL(url);
  };

  if (step === 'drive') {
    return (
      <DriveSheetMusicPickerSheet
        accessToken={authorization.authState.accessToken}
        describeDuplicate={describeAlreadyInLibrary}
        existingSources={savedSources}
        onClose={() => setStep('choices')}
        onPick={(file) => add(createDriveAddition(file))}
        onReconnectDrive={authorization.startAuthorization}
      />
    );
  }

  if (step === 'device') {
    return (
      <SaveToDriveSheet
        accessToken={authorization.authState.accessToken}
        hasWriteAccess={authorization.hasWriteAccess}
        isAuthorizing={authorization.isBusy}
        onClose={() => setStep('choices')}
        onOpenExternal={openExternal}
        onReconnectDrive={authorization.startAuthorization}
        onSaved={async (file) => {
          const addition = createUploadedAddition(file);

          return addition && (await add(addition)) ? 'linked' : 'failed';
        }}
        onStartAuthorization={authorization.startAuthorization}
      />
    );
  }

  return (
    <BottomSheetSurface
      eyebrow="Library"
      isVisible
      onClose={close}
      title="Add sheet music"
    >
      <Text style={styles.copy}>
        {describeSaveDestination(request.folderName)}
      </Text>
      <AddSheetMusicPanel
        backLabel="Cancel"
        describeDuplicate={describeAlreadyInLibrary}
        existingSources={savedSources}
        onAddLink={add}
        onBack={close}
        onChooseDevice={
          CAN_ADD_FROM_DEVICE ? () => setStep('device') : undefined
        }
        onChooseDrive={() => setStep('drive')}
        onOpenExternal={openExternal}
        suggestedQuery={NO_SUGGESTION}
      />
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  copy: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
    lineHeight: 20,
  },
});
