import type {
  PartSelectionRequest,
  PdfLayout,
  SheetMusicSource,
} from '@org/audio-library-models';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import { PageIndicator } from '../pdf-layout/page-indicator';
import type { PageSteps } from '../pdf-layout/page-steps';
import type {
  PdfPageRequest,
  PdfPageState,
} from '../pdf-layout/pdf-page-controls-model';
import { FailureCard } from './failure-card';
import type {
  ViewerFailure,
  ViewerFailureAction,
  ViewerFailureReason,
} from './model';
import { SheetMusicSurface } from './sheet-music-surface';
import type { MarksSurface } from '../marks/drawing/marks-surface-types';
import type { GoToJump } from './go-to/use-go-to';
import type {
  ScoreInfo,
  SheetMusicSurfaceProps,
} from './sheet-music-surface-types';
import type { SheetMusicDocumentState } from './use-sheet-music-document';

export type ViewerOutcome =
  | { info: ScoreInfo | null; kind: 'ready' }
  | { kind: 'failed'; reason: ViewerFailureReason };

type ViewerBodyProps = {
  failure: ViewerFailure | undefined;
  /** Changes when the page area should take keyboard focus back. */
  focusRequest: number;
  /** The PDF page (0-based) to open on, so a surface drawn again keeps the reader's place. */
  initialPage: number | undefined;
  /** The compact landscape layout keeps the page step buttons in its rail; the `Page N of M` chip still floats over the page. */
  isCompact: boolean;
  jump: GoToJump | undefined;
  /** The marks over the document, once they were read. */
  marks: MarksSurface | undefined;
  onCopyOpener: SheetMusicSurfaceProps['onCopyOpener'];
  onFailed: (reason: ViewerFailureReason) => void;
  onFailureAction: (action: ViewerFailureAction) => void;
  onFitZoom: (zoom: number) => void;
  /** Opens `Go to page`; undefined until a PDF has reported its pages. */
  onOpenGoToPage: (() => void) | undefined;
  /** The page area's width, when a PDF is drawn and when it changes. */
  onViewerWidth: (width: number) => void;
  onPageChange: (state: PdfPageState) => void;
  onThumbnailDrawer: SheetMusicSurfaceProps['onThumbnailDrawer'];
  onZoomChange: (zoom: number) => void;
  onRendered: (info: ScoreInfo | null) => void;
  outcome: ViewerOutcome | undefined;
  /** `Page 3 of 81` for an open PDF; undefined for a score. */
  pageIndicator: string | undefined;
  pageRequest: PdfPageRequest | undefined;
  /** `Previous page` and `Next page` beside the indicator; undefined where pages are not turned. */
  pageSteps: PageSteps | undefined;
  pdfLayout: PdfLayout;
  /** Semitones the playing item is shifted, for the score marks. */
  pitchOffset: number;
  selection: PartSelectionRequest | undefined;
  source: SheetMusicSource | undefined;
  state: SheetMusicDocumentState;
  zoom: number;
};

/** The area under the controls: the score, a spinner while it loads, or why it did not open. */
export const ViewerBody = ({
  failure,
  focusRequest,
  initialPage,
  isCompact,
  jump,
  marks,
  onCopyOpener,
  onFailed,
  onFailureAction,
  onFitZoom,
  onOpenGoToPage,
  onViewerWidth,
  onPageChange,
  onThumbnailDrawer,
  onZoomChange,
  onRendered,
  outcome,
  pageIndicator,
  pageRequest,
  pageSteps,
  pdfLayout,
  pitchOffset,
  selection,
  source,
  state,
  zoom,
}: ViewerBodyProps) => {
  if (!source) {
    return (
      <Text style={styles.message}>No sheet music can be shown here.</Text>
    );
  }

  if (failure) {
    return (
      <FailureCard
        failure={failure}
        onAction={onFailureAction}
        source={source}
      />
    );
  }

  return (
    <View style={styles.body}>
      {state.status === 'loaded' ? (
        <SheetMusicSurface
          document={state.document}
          focusRequest={focusRequest}
          initialPage={initialPage}
          jump={jump}
          marks={marks}
          key={`${source.id}:${source.format}`}
          onCopyOpener={onCopyOpener}
          onFailed={onFailed}
          onFitZoom={onFitZoom}
          onPageChange={onPageChange}
          onThumbnailDrawer={onThumbnailDrawer}
          onViewerWidth={onViewerWidth}
          onZoomChange={onZoomChange}
          onRendered={onRendered}
          pageRequest={pageRequest}
          pdfLayout={pdfLayout}
          pitchOffset={pitchOffset}
          selection={selection}
          zoom={zoom}
        />
      ) : null}
      {pageIndicator && onOpenGoToPage && outcome?.kind === 'ready' ? (
        <PageIndicator
          onPress={onOpenGoToPage}
          steps={isCompact ? undefined : pageSteps}
          text={pageIndicator}
        />
      ) : null}
      {outcome?.kind !== 'ready' ? (
        <View pointerEvents="none" style={styles.loading}>
          <ActivityIndicator
            accessibilityLabel="Loading sheet music"
            color={appTheme.colors.accent}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
  },
});
