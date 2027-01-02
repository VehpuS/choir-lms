import {
  resolvePartSelection,
  type PdfLayout,
  type SheetMusicPartSelection,
  type SheetMusicSource,
} from '@org/audio-library-models';
import { useEffect, useMemo, useRef, useState } from 'react';

import { SurfaceIconButton } from '../../../components/surface-icon-button';
import { registerPianoViewer } from '../../piano/piano-host-store';
import { createAppSheetMusicLoader } from '../app-sheet-music-loader';
import { useGoTo } from './go-to/use-go-to';
import { useCompactViewer } from './use-compact-viewer';
import {
  applyPartChip,
  filterViewableSources,
  hasPartChoice,
  maxViewerZoom,
  resolveExternalUrl,
  type ViewerFailureAction,
} from './model';
import { buildCommentRows } from '../marks/comments/comment-rows-model';
import { useMarkedCopyControl } from '../marked-copy/use-marked-copy-control';
import { useMarksSession } from '../marks/session/use-marks-session';
import { buildViewerAnnotation } from '../marks/components/viewer-annotation';
import { MarksNotices } from '../marks/components/marks-notices';
import { MarksSheets } from '../marks/components/marks-sheets';
import { useBackDismiss } from '../../../components/back-stack/use-back-dismiss';
import { PartChips } from './part-chips';
import { buildMyPartChip, learnPartName } from '../my-parts/my-parts-model';
import { useRequestedSelection } from '../my-parts/use-requested-selection';
import {
  updateMyPartsPreferences,
  useMyPartsPreferences,
} from '../my-parts/my-parts-store';
import { buildRailPageGroup } from '../pdf-layout/page-rail-group';
import { SourceChips } from './source-chips';
import { useSheetMusicDocument } from './use-sheet-music-document';
import { ViewerBody, type ViewerOutcome } from './viewer-body';
import { resolveViewerFailure } from './viewer-failure';
import { usePageAreaFocus } from './use-page-area-focus';
import { usePdfViewerControls } from './use-pdf-viewer-controls';
import { useViewerZoom } from './use-viewer-zoom';
import { practiceToolsOverlay } from '../../practice-tools/practice-tools-overlay';
import { usePracticeTools } from '../../practice-tools/use-practice-tools';
import { ViewerLayout } from './viewer-layout';
import { ViewerGoToDrawer } from './viewer-go-to-drawer';
import { ViewerNotices } from './viewer-notices';
import { ViewerPracticeDock } from './viewer-practice-dock';
import { usePitchFollow } from './use-track-pitch-offset';
import { ViewerToolbar } from './viewer-toolbar';
import { useBestEffortKeepAwake } from '../../../hooks/use-best-effort-keep-awake';

// Reading music means holding the phone or tablet up, so the screen stays on
// while the viewer is open; the hook releases the lock when it unmounts.
const KEEP_AWAKE_TAG = 'sheet-music-viewer';

type SheetMusicViewerProps = {
  /** The current Drive access token, or undefined when Drive is not connected. */
  getDriveAccessToken: () => string | undefined;
  /** Something is loaded to play, whether or not it can be toggled right now. */
  hasLoadedItem: boolean;
  /** The score belongs to the track being played, so it follows its pitch shift. */
  followsPlayback?: boolean;
  initialSourceId: string;
  isPlaybackToggleDisabled: boolean;
  isPlaying: boolean;
  onChangePartSelection: (
    sourceId: string,
    selection: SheetMusicPartSelection,
  ) => void;
  onChangePdfLayout: (sourceId: string, layout: PdfLayout | null) => void;
  onClose: () => void;
  onOpenExternal: (url: string) => void;
  onReconnectDrive: () => void;
  /** Opens the Save to Drive flow for a link the browser could not read. */
  onSaveToDrive?: (source: SheetMusicSource) => void;
  onTogglePlayback: () => void;
  /** The owning track's name. */
  ownerName: string;
  sources: readonly SheetMusicSource[];
  /** Opens `Save a copy with marks` once the document is drawn. */
  startsSavingCopy?: boolean;
  /** Said under the title in place of the source's label. */
  subtitle?: string;
};

/**
 * The full-screen sheet music viewer: the source switcher, the part controls
 * for MusicXML and MIDI, the score itself, zoom, and a play/pause control. It
 * loads a source only when shown and cancels the request when closed.
 *
 * A phone held sideways is too short for a header, two chip rows, and a
 * toolbar above the score, so below a height limit the controls move into a
 * slim rail beside the score and the chips share one row.
 */
export const SheetMusicViewer = ({
  followsPlayback = true,
  getDriveAccessToken,
  hasLoadedItem,
  initialSourceId,
  isPlaybackToggleDisabled,
  isPlaying,
  onChangePartSelection,
  onChangePdfLayout,
  onClose,
  onOpenExternal,
  onReconnectDrive,
  onSaveToDrive,
  onTogglePlayback,
  ownerName,
  sources,
  startsSavingCopy = false,
  subtitle,
}: SheetMusicViewerProps) => {
  useBestEffortKeepAwake(KEEP_AWAKE_TAG);
  // The viewer is a Modal above the shell, so it carries its own docked piano
  // and the shell's steps aside while this is open.
  useEffect(registerPianoViewer, []);

  const isCompact = useCompactViewer();
  const practiceTools = usePracticeTools();
  const viewable = useMemo(() => filterViewableSources(sources), [sources]);
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [chosen, setChosen] = useState<
    Record<string, SheetMusicPartSelection | undefined>
  >({});
  const [drawn, setDrawn] = useState<{
    document: unknown;
    outcome: ViewerOutcome;
  }>();
  const source = viewable.find(({ id }) => id === sourceId) ?? viewable[0];
  const myParts = useMyPartsPreferences();
  const ownSelection = source
    ? source.id in chosen
      ? chosen[source.id]
      : source.partSelection
    : undefined;
  const selection = useRequestedSelection(ownSelection, myParts);

  // The loader reads the token when a request starts, so a Drive reconnection
  // is picked up by `Try again` without rebuilding it.
  const tokenReader = useRef(getDriveAccessToken);

  tokenReader.current = getDriveAccessToken;

  const loader = useMemo(
    () => createAppSheetMusicLoader(() => tokenReader.current()),
    [],
  );
  const { retry, state } = useSheetMusicDocument(source, loader);
  const outcome =
    state.status === 'loaded' && drawn?.document === state.document
      ? drawn.outcome
      : undefined;
  const failure = resolveViewerFailure({
    canSaveToDrive: onSaveToDrive !== undefined,
    outcome,
    source,
    state,
  });
  const info = outcome?.kind === 'ready' ? outcome.info : null;
  const isPdf = state.status === 'loaded' && state.document.format === 'pdf';
  const marks = useMarksSession(source?.location);
  const commentRows = useMemo(
    () => buildCommentRows(marks.comments, info),
    [info, marks.comments],
  );
  const { after, focusRequest, returnFocus } = usePageAreaFocus();
  const { goToPage, onViewerWidth, pageSteps, pdfLayout, pdfPages } =
    usePdfViewerControls({
      after,
      comments: commentRows,
      isPdf,
      onChangePdfLayout,
      onComment: ({ id }) => marks.pointOut(id),
      returnFocus,
      source,
    });
  const viewerZoom = useViewerZoom(info !== null, maxViewerZoom(isPdf));
  const goTo = useGoTo();
  const canGoTo = info !== null && info.bars.barCount > 0;
  const hasParts = info !== null && hasPartChoice(info.parts);
  // The score follows the playing track's pitch shift while it is marked.
  const follow = usePitchFollow(
    info !== null,
    followsPlayback && !isPlaybackToggleDisabled,
  );
  const canAnnotate = outcome?.kind === 'ready' && marks.isReady;
  const markedCopy = useMarkedCopyControl({
    comments: commentRows,
    isReady: canAnnotate,
    marks: marks.marks,
    onClosed: returnFocus,
    score: info,
    startsOpen: startsSavingCopy,
    title: source?.label ?? ownerName,
  });
  // Back and Escape leave the annotating mode before the viewer.
  const close = marks.isAnnotating ? marks.finish : onClose;

  useBackDismiss(marks.isAnnotating, marks.finish);

  const hasSwitcher = viewable.length > 1 && source !== undefined;

  const handleFailureAction = (action: ViewerFailureAction) => {
    if (action === 'reconnect-drive') {
      onReconnectDrive();
    } else if (action === 'try-again') {
      retry();
    } else if (action === 'save-to-drive') {
      if (source) {
        onSaveToDrive?.(source);
      }
    } else if (source) {
      onOpenExternal(resolveExternalUrl(source));
    }
  };

  const handleChip = (key: string) => {
    if (!source || !info) {
      return;
    }

    const next = applyPartChip(info.parts, info.resolved, key);

    if (next === undefined) {
      return;
    }

    setChosen((current) => ({ ...current, [source.id]: next }));
    onChangePartSelection(source.id, next);

    // Using the chips is what teaches the app a singer's line: remember it when
    // exactly one part is left showing.
    const learned = learnPartName(
      resolvePartSelection(info.parts, next).visible,
    );

    if (learned) {
      updateMyPartsPreferences({ latestPart: learned });
    }
  };

  const sourceChips = hasSwitcher ? (
    <SourceChips
      onSelect={setSourceId}
      selectedId={source.id}
      sources={viewable}
    />
  ) : null;
  const partChips = hasParts ? (
    <PartChips
      info={info}
      myPart={buildMyPartChip(info.resolved.visible, myParts.parts)}
      onPressChip={handleChip}
      onPressMyPart={(chip) =>
        updateMyPartsPreferences({ parts: chip.nextParts })
      }
    />
  ) : null;
  const body = (
    <ViewerBody
      failure={failure}
      focusRequest={focusRequest}
      jump={goTo.jump}
      marks={marks.surface}
      onCopyOpener={markedCopy.onCopyOpener}
      onFailed={(reason) =>
        setDrawn({
          document: state.status === 'loaded' ? state.document : undefined,
          outcome: { kind: 'failed', reason },
        })
      }
      onFailureAction={handleFailureAction}
      initialPage={pdfPages.page}
      isCompact={isCompact}
      onFitZoom={viewerZoom.onFitZoom}
      onOpenGoToPage={goToPage.open}
      onPageChange={pdfPages.onPageChange}
      onThumbnailDrawer={goToPage.onThumbnailDrawer}
      onViewerWidth={onViewerWidth}
      onZoomChange={viewerZoom.setZoom}
      onRendered={(next) =>
        setDrawn({
          document: state.status === 'loaded' ? state.document : undefined,
          outcome: { info: next, kind: 'ready' },
        })
      }
      outcome={outcome}
      pageIndicator={pdfPages.controls.indicator}
      pageRequest={pdfPages.request}
      pageSteps={pageSteps}
      pdfLayout={pdfLayout.layout}
      pitchOffset={follow.pitchOffset}
      selection={selection}
      source={source}
      state={state}
      zoom={viewerZoom.zoom}
    />
  );
  const drawer = (
    <ViewerGoToDrawer
      comments={commentRows}
      goTo={goTo}
      info={info}
      onComment={({ hiddenPartKey, id }) => {
        if (hiddenPartKey) {
          handleChip(hiddenPartKey);
        }

        marks.pointOut(id);
      }}
    />
  );
  const toolbar = (orientation: 'column' | 'row') => (
    <ViewerToolbar
      hasLoadedItem={hasLoadedItem}
      isPlaybackToggleDisabled={isPlaybackToggleDisabled}
      isPlaying={isPlaying}
      onTogglePlayback={onTogglePlayback}
      isFitted={viewerZoom.isFitted}
      maxZoom={viewerZoom.maxZoom}
      onFit={info ? after(viewerZoom.fit) : undefined}
      onGoTo={canGoTo ? goTo.open : undefined}
      onZoomIn={after(viewerZoom.zoomIn)}
      onZoomOut={after(viewerZoom.zoomOut)}
      orientation={orientation}
      isScore={info !== null && !isPdf}
      pageGroup={
        orientation === 'column'
          ? buildRailPageGroup({
              isReady: Boolean(goToPage.open && pdfPages.controls.indicator),
              steps: pageSteps,
            })
          : undefined
      }
      pdfLayout={pdfLayout.button}
      practiceTools={practiceTools}
      zoom={viewerZoom.zoom}
    />
  );
  const annotateButton = canAnnotate ? (
    <SurfaceIconButton
      accessibilityLabel="Annotate"
      icon="pencil-line"
      onPress={marks.start}
    />
  ) : null;
  const closeButton = (
    <SurfaceIconButton
      accessibilityLabel="Close sheet music"
      icon="close"
      onPress={onClose}
    />
  );

  return (
    <ViewerLayout
      annotateButton={annotateButton}
      annotation={buildViewerAnnotation({
        isCompact,
        playback: hasLoadedItem
          ? {
              isDisabled: isPlaybackToggleDisabled,
              isPlaying,
              onToggle: onTogglePlayback,
            }
          : undefined,
        session: marks,
      })}
      body={
        <>
          {body}
          {drawer}
          {pdfLayout.sheet}
          {goToPage.sheet}
          <MarksSheets
            onOpenComments={canGoTo ? goTo.open : goToPage.open}
            onSaveCopy={markedCopy.open}
            session={marks}
          />
          {markedCopy.sheet}
        </>
      }
      closeButton={closeButton}
      isCompact={isCompact}
      notices={
        <ViewerNotices
          marks={<MarksNotices session={marks} />}
          partInfo={hasParts ? info : null}
          pitchOffsetLabel={follow.offsetLabel}
        />
      }
      onClose={close}
      overlay={(placement) =>
        hasLoadedItem ? practiceToolsOverlay(practiceTools, placement) : null
      }
      ownerName={ownerName}
      partChips={partChips}
      piano={
        <ViewerPracticeDock
          focusRange={info?.noteRange}
          isCompact={isCompact}
        />
      }
      sourceChips={sourceChips}
      sourceLabel={subtitle ?? source?.label}
      toolbar={toolbar}
    />
  );
};
