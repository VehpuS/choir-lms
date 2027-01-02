import { StyleSheet, Text, View } from 'react-native';

import { SurfaceIconButton } from '../../../../components/surface-icon-button';
import { appTheme } from '../../../../utils/theme';
import type { MarksTool } from '../marks-tools';
import type { MarksSession } from '../session/use-marks-session';
import { MarkColorRow } from './mark-color-row';
import { MarkSizeSlider } from './mark-size-slider';
import { ShapeChoices } from './shape-choices';

type MarksStyleBarProps = {
  /** A phone on its side: one row above the score in place of two under it. */
  isCompact: boolean;
  session: MarksSession;
};

const HINTS: Partial<Record<MarksTool, string>> = {
  eraser: 'Tap or rub a mark to remove it.',
  select:
    'Tap a mark to move, resize or change it. Drag anywhere else to scroll.',
};
const FULL_MESSAGE =
  'This file holds all the marks it can. Remove some to add more.';

/** What can be done with the selected mark, beside its color and size. */
const SelectedActions = ({ session }: { session: MarksSession }) => {
  const { selected } = session;

  return selected ? (
    <View style={styles.actions}>
      {'text' in selected ? (
        <SurfaceIconButton
          accessibilityLabel="Edit text"
          icon="pencil-outline"
          onPress={session.edit}
        />
      ) : null}
      <SurfaceIconButton
        accessibilityLabel="Duplicate"
        disabled={session.isFull}
        icon="content-copy"
        onPress={session.duplicateSelected}
      />
      <SurfaceIconButton
        accessibilityLabel="Delete"
        icon="trash-can-outline"
        onPress={session.deleteSelected}
      />
    </View>
  ) : null;
};

/**
 * Color and size of the tool in use, or of the selected mark. Where there is
 * neither, it says what the tool does.
 */
export const MarksStyleBar = ({ isCompact, session }: MarksStyleBarProps) => {
  const { style, styledKey, tool } = session;

  if (!style || !styledKey) {
    return (
      <View style={styles.hint}>
        <Text style={styles.hintText}>{HINTS[tool]}</Text>
      </View>
    );
  }

  return (
    <View style={isCompact ? styles.barCompact : styles.bar}>
      <View style={isCompact ? styles.colorsCompact : undefined}>
        <MarkColorRow
          color={style.color}
          onChange={(color, phase) => session.changeStyle({ color }, phase)}
          onPickerDone={session.endStyleDrag}
          pickedColor={session.pickedColor}
          styleKey={styledKey}
        />
      </View>
      {session.isFull && !session.selected ? (
        <Text style={styles.hintText}>{FULL_MESSAGE}</Text>
      ) : styledKey === 'comment' ? (
        session.selected ? (
          <View style={styles.sizeRow}>
            <Text style={[styles.hintText, styles.commentLabel]}>Comment</Text>
            <SelectedActions session={session} />
          </View>
        ) : null
      ) : (
        <View style={styles.sizeRow}>
          {tool === 'shape' ? <ShapeChoices session={session} /> : null}
          <MarkSizeSlider
            onChange={(size, phase) => session.changeStyle({ size }, phase)}
            onDone={session.endStyleDrag}
            style={style}
            styleKey={styledKey}
          />
          <SelectedActions session={session} />
        </View>
      )}
    </View>
  );
};

const COMPACT_COLORS_WIDTH = 276;
/** On a wide window the controls stay together, near one another. */
export const MARKS_BAR_MAX_WIDTH = 520;

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  bar: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MARKS_BAR_MAX_WIDTH,
    gap: appTheme.space.xxs,
  },
  barCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.md,
  },
  colorsCompact: {
    width: COMPACT_COLORS_WIDTH,
  },
  commentLabel: {
    flex: 1,
  },
  hint: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MARKS_BAR_MAX_WIDTH,
    minHeight: appTheme.space.touchTarget,
    justifyContent: 'center',
  },
  hintText: {
    ...appTheme.type.rowMeta,
    flexShrink: 1,
    color: appTheme.colors.textMuted,
  },
  sizeRow: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
  },
});
