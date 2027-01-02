import {
  sheetMusicLocationKey,
  toSheetMusicAddition,
  type NamedLoop,
  type SheetMusicAddition,
} from '@org/audio-library-models';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';

import type { useGoogleDriveAuthorization } from '../../../auth/google-drive/hooks/use-authorization';
import type { useSavedTrackPlayback } from '../../playback/hooks/use-saved-track-playback';
import { subscribeToSavedItemRequests } from '../../components/saved-item-menu/saved-item-requests';
import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import {
  type SheetMusicItem,
  type useSourceSheetMusic,
} from '../hooks/use-source-sheet-music';
import { suggestSheetMusicQuery } from '../sheet-music-search-terms';
import { getMarksStore } from '../marks/store/marks-store-instance';
import { SheetMusicViewer } from '../viewer';
import { isViewableSource, resolveExternalUrl } from '../viewer/model';
import {
  createDriveAddition,
  createUploadedAddition,
} from '../drive-picker/model';
import {
  COMPOSITE_SHEET_MUSIC_ADD_LABEL,
  COMPOSITE_SHEET_MUSIC_EMPTY_MESSAGE,
  COMPOSITE_SHEET_MUSIC_LIMIT_MESSAGE,
  buildCompositeSheetMusicView,
  resolveCompositeSheetMusicOwner,
} from '../../composite/content/composite-sheet-music-model';
import {
  getCompositeStore,
  useComposites,
} from '../../composite/store/composite-store-instance';
import { resolveCompositeSheetMusicOps } from '../../composite/content/composite-sheet-music-ops';
import { LibraryScorePickerSheet } from '../attach/library-score-picker-sheet';
import { DriveSheetMusicPickerSheet } from '../drive-picker/drive-sheet-music-picker-sheet';
import { SheetMusicManagerSheet } from './sheet-music-manager-sheet';
import { resolveSheetMusicViewTarget } from './view-request-model';
import { requestLibrarySheetMusic } from '../saved/library-sheet-music-requests';
import type { SaveLinkOutcome } from '../save-to-drive/save-flow-model';
import { SaveToDriveSheet } from '../save-to-drive/save-to-drive-sheet';
import type { SavedDriveFileResult } from '../save-to-drive/use-save-to-drive';
import {
  createSavedSheetMusicOps,
  resolveSavedSheetMusicTarget,
} from '../saved/saved-sheet-music-target';
import {
  describeSavedSheetMusic,
  type LibraryFilesPlacement,
} from '../saved/saved-sheet-music-folder';
import {
  getSavedSheetMusicStore,
  useSavedSheetMusic,
} from '../saved/saved-sheet-music-store-instance';

type SheetMusicHostProps = {
  authorization: Pick<
    ReturnType<typeof useGoogleDriveAuthorization>,
    'authState' | 'hasWriteAccess' | 'isBusy' | 'startAuthorization'
  >;
  library: {
    files: LibraryFilesPlacement;
    savedLibrarySources: readonly DriveLibrarySource[];
    savedLoops: readonly NamedLoop[];
    sheetMusic: ReturnType<typeof useSourceSheetMusic>;
  };
  playback: Pick<
    ReturnType<typeof useSavedTrackPlayback>,
    | 'activePlayableItem'
    | 'isPreparing'
    | 'playbackState'
    | 'toggleActivePlayback'
  >;
};

/** What the Save to Drive sheet is saving: a link the browser could not read, or a device file. */
type SaveTarget = { kind: 'device' } | { kind: 'link'; sourceId: string };

// The browser's file chooser is the only way to read a device file today.
const CAN_SAVE_TO_DRIVE = Platform.OS === 'web';

/**
 * Opens the sheet music manager when any menu asks for it over the saved-item
 * request channel, and the full-screen viewer from a source's `View`. A loop or
 * adjusted track manages its owning track's list (design Decision 8). A
 * `sheet-music-view` request opens the viewer alone, and closing it closes
 * everything (stem-sheet-music-shortcut design Decisions 3-4). Sheet music
 * saved in the library opens the same way, with no track behind it.
 */
export const SheetMusicHost = ({
  authorization,
  library,
  playback,
}: SheetMusicHostProps) => {
  const { savedLibrarySources, savedLoops, sheetMusic } = library;
  const [trackItem, setItem] = useState<SheetMusicItem | null>(null);
  // A composite shows the combined list of its stems (composite-tracks 8.1).
  const [compositeId, setCompositeId] = useState<string | null>(null);
  const composites = useComposites();
  const savedSheetMusic = useSavedSheetMusic();
  const composite = compositeId
    ? composites.find(({ id }) => id === compositeId)
    : undefined;
  const savedKeys = useMemo(
    () =>
      new Set(
        savedSheetMusic.map(({ source }) =>
          sheetMusicLocationKey(source.location),
        ),
      ),
    [savedSheetMusic],
  );
  const compositeView = useMemo(
    () =>
      composite
        ? buildCompositeSheetMusicView(composite, savedLibrarySources)
        : null,
    [composite, savedLibrarySources],
  );
  const item = trackItem;
  // A score saved in the library stands alone: its list is itself.
  const [savedSheetMusicId, setSavedSheetMusicId] = useState<string | null>(
    null,
  );
  const savedScore = savedSheetMusicId
    ? savedSheetMusic.find(({ id }) => id === savedSheetMusicId)
    : undefined;
  const [viewerSourceId, setViewerSourceId] = useState<string | null>(null);
  // Opened straight on one source: no manager under the viewer.
  const [isViewerOnly, setIsViewerOnly] = useState(false);
  // Opened from a row's `Save a copy with marks`.
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [picking, setPicking] = useState<'drive' | 'library' | null>(null);
  // Remounting the manager after a Drive pick returns it to the list.
  const [managerKey, setManagerKey] = useState(0);
  const [saveTarget, setSaveTarget] = useState<SaveTarget | null>(null);
  // The track's source count when a device file was added, so the viewer opens
  // on the new source once the refreshed list has it.
  const [openAfterCount, setOpenAfterCount] = useState<number | null>(null);

  useEffect(() => {
    return subscribeToSavedItemRequests((request) => {
      if (request.action === 'library-sheet-music-view') {
        const target = resolveSavedSheetMusicTarget(
          getSavedSheetMusicStore().getSnapshot(),
          request.id,
        );

        if (target?.kind === 'external') {
          void Linking.openURL(target.url);
        } else if (target) {
          setItem(null);
          setCompositeId(null);
          setSavedSheetMusicId(target.sheetMusicId);
          setIsViewerOnly(true);
          setIsSavingCopy(request.savesCopy === true);
          setViewerSourceId(target.sheetMusicId);
        }
        return;
      }

      if (request.action === 'composite-sheet-music') {
        setSavedSheetMusicId(null);
        setItem(null);
        // With a source of its own list, the viewer alone opens on it.
        setIsViewerOnly(request.sheetMusicId !== undefined);
        setViewerSourceId(request.sheetMusicId ?? null);
        setCompositeId(request.id);
        return;
      }

      if (request.action === 'sheet-music-view') {
        const target = resolveSheetMusicViewTarget(
          { trackId: request.id, sheetMusicId: request.sheetMusicId },
          savedLibrarySources,
        );

        if (target?.kind === 'external') {
          void Linking.openURL(target.url);
          return;
        }

        setCompositeId(null);
        setSavedSheetMusicId(null);
        setItem(target?.item ?? null);
        setIsViewerOnly(target?.kind === 'viewer');
        setViewerSourceId(
          target?.kind === 'viewer' ? target.sheetMusicId : null,
        );
        return;
      }

      if (request.action !== 'sheet-music') {
        return;
      }

      setCompositeId(null);
      setSavedSheetMusicId(null);
      setIsViewerOnly(false);

      if (request.kind === 'loop') {
        const loop = savedLoops.find(({ id }) => id === request.id);

        setItem(loop ? { id: loop.id, sourceId: loop.sourceId } : null);
        return;
      }

      const source = savedLibrarySources.find(({ id }) => id === request.id);

      setItem(source ?? null);
    });
  }, [savedLibrarySources, savedLoops]);

  const ops = savedScore
    ? createSavedSheetMusicOps(getSavedSheetMusicStore())
    : resolveCompositeSheetMusicOps({
        composite,
        savedLibrarySources,
        sheetMusic,
        store: getCompositeStore(),
        trackItem,
        view: compositeView,
      });
  const resolution = savedScore
    ? {
        owner: { name: savedScore.source.label, sourceLocation: undefined },
        sheetMusic: [savedScore.source],
      }
    : composite
      ? {
          owner: resolveCompositeSheetMusicOwner(
            composite,
            savedLibrarySources,
          ),
          sheetMusic: compositeView?.sources ?? [],
        }
      : item
        ? sheetMusic.sheetMusicFor(item)
        : null;
  const currentSources = resolution?.sheetMusic;
  // Read when an upload finishes, which can be long after the sheet opened.
  const sourcesRef = useRef(currentSources);

  sourcesRef.current = currentSources;

  useEffect(() => {
    if (openAfterCount === null || !currentSources) {
      return;
    }

    const added = currentSources[currentSources.length - 1];

    if (currentSources.length > openAfterCount && added) {
      setViewerSourceId(added.id);
      setOpenAfterCount(null);
    }
  }, [currentSources, openAfterCount]);

  if (!ops || !resolution?.owner) {
    return null;
  }

  const { owner, sheetMusic: sources } = resolution;
  const openExternal = (url: string) => {
    void Linking.openURL(url);
  };
  const linkToSave =
    saveTarget?.kind === 'link'
      ? sources.find(({ id }) => id === saveTarget.sourceId)
      : undefined;

  // A saved file replaces the link (keeping its id, label, and part selection)
  // or, from the device, is added as a new Drive source; the viewer then opens
  // on it. A link removed while the upload ran is reported, not brought back.
  const closeAll = () => {
    setItem(null);
    setCompositeId(null);
    setSavedSheetMusicId(null);
    setSaveTarget(null);
    setViewerSourceId(null);
    setIsViewerOnly(false);
    setIsSavingCopy(false);
    setPicking(null);
  };

  /** Adds what a picker returned and goes back to the list; false when it failed. */
  const addPicked = async (addition: SheetMusicAddition): Promise<boolean> => {
    const wasAdded = await ops.add(addition);

    if (wasAdded) {
      setPicking(null);
      setManagerKey((key) => key + 1);
    }

    return wasAdded;
  };

  const linkSavedFile = async (
    file: SavedDriveFileResult,
  ): Promise<SaveLinkOutcome> => {
    if (saveTarget?.kind === 'link') {
      const { sourceId } = saveTarget;

      const replaced = sourcesRef.current?.find(({ id }) => id === sourceId);

      if (!replaced) {
        return 'source-removed';
      }

      // The link will open another file. The marks made on the first go there
      // before it does, so the score never opens without them.
      const hasMarks = await getMarksStore()
        .copy(replaced.location, {
          fileId: file.fileId,
          kind: 'drive',
          name: file.name,
        })
        .then(
          () => true,
          () => false,
        );

      if (!hasMarks || !(await ops.replaceWithDrive(sourceId, file))) {
        return 'failed';
      }

      setSaveTarget(null);
      setViewerSourceId(sourceId);

      return 'linked';
    }

    const addition = createUploadedAddition(file);
    const countBefore = sourcesRef.current?.length ?? 0;
    const wasAdded = addition !== null && (await ops.add(addition));

    if (!wasAdded) {
      return 'failed';
    }

    setSaveTarget(null);
    setManagerKey((key) => key + 1);
    setOpenAfterCount(countBefore);

    return 'linked';
  };

  return (
    <>
      {isViewerOnly ? null : (
        <SheetMusicManagerSheet
          key={managerKey}
          canMutate={true}
          onAddLink={ops.add}
          onChooseDevice={
            CAN_SAVE_TO_DRIVE
              ? () => setSaveTarget({ kind: 'device' })
              : undefined
          }
          onChooseDrive={() => setPicking('drive')}
          onChooseLibrary={
            savedSheetMusic.length > 0 ? () => setPicking('library') : undefined
          }
          combined={
            compositeView
              ? {
                  addLabel: COMPOSITE_SHEET_MUSIC_ADD_LABEL,
                  editableIds: compositeView.editableIds,
                  emptyMessage: COMPOSITE_SHEET_MUSIC_EMPTY_MESSAGE,
                  limitMessage: COMPOSITE_SHEET_MUSIC_LIMIT_MESSAGE,
                  ownCount: compositeView.ownCount,
                  useLines: compositeView.useLines,
                }
              : undefined
          }
          onClose={closeAll}
          onOpenExternal={openExternal}
          onOpenSource={(source) => {
            if (isViewableSource(source)) {
              setViewerSourceId(source.id);
              return;
            }

            openExternal(resolveExternalUrl(source));
          }}
          onRemove={(source) => ops.remove(source.id)}
          libraryCopies={{
            keys: savedKeys,
            onCopy: (source) =>
              requestLibrarySheetMusic({
                kind: 'copy',
                ownerName: owner.name,
                source,
              }),
          }}
          onRename={(source, label) => ops.update(source.id, { label })}
          onSaveToDrive={
            CAN_SAVE_TO_DRIVE
              ? (source) => setSaveTarget({ kind: 'link', sourceId: source.id })
              : undefined
          }
          ownerName={owner.name}
          sources={sources}
          suggestedQuery={suggestSheetMusicQuery(owner.name)}
        />
      )}
      {picking === 'library' ? (
        <LibraryScorePickerSheet
          existingSources={sources}
          onClose={() => setPicking(null)}
          onPick={(source) => addPicked(toSheetMusicAddition(source))}
          ownerName={owner.name}
          placement={library.files}
          saved={savedSheetMusic}
        />
      ) : null}
      {picking === 'drive' ? (
        <DriveSheetMusicPickerSheet
          existingSources={sources}
          accessToken={authorization.authState.accessToken}
          onClose={() => setPicking(null)}
          onPick={(file) => addPicked(createDriveAddition(file))}
          onReconnectDrive={authorization.startAuthorization}
        />
      ) : null}
      {viewerSourceId ? (
        <SheetMusicViewer
          followsPlayback={savedScore === undefined}
          getDriveAccessToken={() => authorization.authState.accessToken}
          hasLoadedItem={playback.activePlayableItem !== null}
          initialSourceId={viewerSourceId}
          isPlaybackToggleDisabled={
            playback.activePlayableItem === null || playback.isPreparing
          }
          isPlaying={playback.playbackState === 'playing'}
          onChangePartSelection={(sourceId, partSelection) => {
            void ops.update(sourceId, { partSelection });
          }}
          onChangePdfLayout={(sourceId, pdfLayout) => {
            void ops.update(sourceId, { pdfLayout });
          }}
          onClose={() => {
            if (isViewerOnly) {
              closeAll();
              return;
            }

            setViewerSourceId(null);
          }}
          onOpenExternal={openExternal}
          onReconnectDrive={authorization.startAuthorization}
          onSaveToDrive={
            CAN_SAVE_TO_DRIVE
              ? (source) => setSaveTarget({ kind: 'link', sourceId: source.id })
              : undefined
          }
          onTogglePlayback={() => {
            void playback.toggleActivePlayback();
          }}
          ownerName={owner.name}
          sources={sources}
          startsSavingCopy={isSavingCopy}
          subtitle={
            savedScore
              ? describeSavedSheetMusic(savedScore, library.files)
              : undefined
          }
        />
      ) : null}
      {saveTarget && (saveTarget.kind === 'device' || linkToSave) ? (
        <SaveToDriveSheet
          accessToken={authorization.authState.accessToken}
          hasWriteAccess={authorization.hasWriteAccess}
          isAuthorizing={authorization.isBusy}
          onClose={() => setSaveTarget(null)}
          onOpenExternal={openExternal}
          onReconnectDrive={authorization.startAuthorization}
          onSaved={linkSavedFile}
          onStartAuthorization={authorization.startAuthorization}
          source={linkToSave}
          trackFolder={owner.sourceLocation}
        />
      ) : null}
    </>
  );
};
