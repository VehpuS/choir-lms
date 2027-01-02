import type { SheetMusicMark } from '@org/audio-library-models';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { SegmentedControl } from '../../../components/segmented-control';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { RememberChoiceRow } from '../../components/remember-choice-row';
import type {
  CommentRow,
  CommentedScore,
} from '../marks/comments/comment-rows-model';
import { CopyPreview } from './copy-preview';
import type { CopyOpener } from './copy-types';
import type { CopyFormat } from './create-marked-copy';
import {
  COPY_UNAVAILABLE,
  SAVE_COPY_LABEL,
  describeComments,
  describeCopy,
  describeProgress,
} from './marked-copy-model';
import { useMarkedCopy } from './use-marked-copy';

const FORMATS: readonly { label: string; value: CopyFormat }[] = [
  { label: 'PDF, all pages', value: 'pdf' },
  { label: 'Picture, this page', value: 'png' },
];

type MarkedCopySheetProps = {
  comments: readonly CommentRow[];
  marks: readonly SheetMusicMark[];
  onClose: () => void;
  open: CopyOpener;
  /** Null for a PDF. */
  score: CommentedScore | null;
  title: string;
};

/** Saves the document as it looks with its marks, as a PDF or a picture. */
export const MarkedCopySheet = ({
  comments,
  marks,
  onClose,
  open,
  score,
  title,
}: MarkedCopySheetProps) => {
  const isWide = useWindowDimensions().width >= WIDE_MIN_WIDTH;
  const copy = useMarkedCopy({
    content: { comments, marks },
    onDone: onClose,
    open,
    title,
  });
  const { format, state } = copy;
  const isMaking = state.kind === 'making';
  const isReady = state.kind === 'choosing' || state.kind === 'made';
  const fileWord = format === 'pdf' ? 'PDF' : 'picture';
  const problem =
    state.kind === 'unavailable'
      ? COPY_UNAVAILABLE
      : state.kind === 'choosing'
        ? state.problem
        : undefined;

  return (
    <BottomSheetSurface
      eyebrow={title}
      footer={
        <View style={styles.actions}>
          <OutlinedActionButton
            fill
            label="Cancel"
            onPress={isMaking ? copy.stop : onClose}
          />
          <OutlinedActionButton
            disabled={!isReady}
            fill
            icon="content-save-outline"
            isBusy={isMaking}
            label={`${state.kind === 'made' ? 'Share' : 'Save'} ${fileWord}`}
            onPress={copy.save}
            variant="accent"
          />
        </View>
      }
      isVisible
      onClose={onClose}
      scrollable={!isWide}
      title={SAVE_COPY_LABEL}
    >
      <View style={isWide ? styles.wide : styles.column}>
        <ScrollView
          nestedScrollEnabled
          style={[
            darkScrollbarStyle,
            styles.preview,
            isWide ? styles.previewWide : null,
          ]}
        >
          {state.kind === 'opening' || copy.preview.length === 0 ? (
            <View style={styles.waiting}>
              {state.kind === 'unavailable' ? null : (
                <ActivityIndicator
                  accessibilityLabel="Drawing the page"
                  color={appTheme.colors.accent}
                />
              )}
            </View>
          ) : (
            <CopyPreview pages={copy.preview} />
          )}
        </ScrollView>
        <View style={[styles.column, isWide ? styles.choicesWide : null]}>
          <View
            pointerEvents={isReady ? 'auto' : 'none'}
            style={[styles.column, isReady ? null : styles.off]}
          >
            <SegmentedControl
              accessibilityLabel="What to save"
              onSelect={copy.setFormat}
              options={FORMATS}
              selectedValue={format}
            />
            {comments.length > 0 ? (
              <View>
                <RememberChoiceRow
                  checked={copy.hasComments}
                  label="Write out comments"
                  onToggle={() => copy.setHasComments(!copy.hasComments)}
                />
                <Text style={styles.note}>
                  {describeComments(format, score === null)}
                </Text>
              </View>
            ) : null}
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {isMaking
              ? describeProgress(state.done, state.total)
              : describeCopy(score)}
          </Text>
          {state.kind === 'made' ? (
            <Text style={styles.note}>Your copy is ready to share.</Text>
          ) : null}
          {problem ? (
            <Text accessibilityRole="alert" style={styles.problem}>
              {problem}
            </Text>
          ) : null}
        </View>
      </View>
    </BottomSheetSurface>
  );
};

/** Wide enough for the page beside the choices. */
const WIDE_MIN_WIDTH = 760;
const PREVIEW_HEIGHT = 260;
const PREVIEW_WIDE_HEIGHT = 440;

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  choicesWide: {
    flex: 1,
  },
  column: {
    gap: appTheme.space.md,
  },
  note: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
  },
  off: {
    opacity: 0.5,
  },
  preview: {
    flexGrow: 0,
    height: PREVIEW_HEIGHT,
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.surface,
  },
  previewWide: {
    flex: 1,
    height: PREVIEW_WIDE_HEIGHT,
  },
  problem: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.text,
  },
  waiting: {
    height: PREVIEW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: {
    flexDirection: 'row',
    gap: appTheme.space.lg,
    flexShrink: 1,
    minHeight: 0,
  },
});
