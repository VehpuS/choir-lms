import { StyleSheet, Text, View } from 'react-native';

import { SurfaceIconButton } from '../../../../components/surface-icon-button';
import { appTheme } from '../../../../utils/theme';
import { InteractionChip } from '../../../components/interaction-chip';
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
  select: 'Tap a mark to change it. Drag anywhere else to scroll.',
};
const SEVERAL_HINT = 'Tap marks, or drag a box around them.';
const FULL_MESSAGE =
  'This file holds all the marks it can. Remove some to add more.';

/** Lets `Select` take several marks, and counts them. */
const SeveralChip = ({ session }: { session: MarksSession }) => {
  const { isSelectingSeveral, selection } = session;
  const hasCount = isSelectingSeveral && selection.length > 0;

  return (
    <InteractionChip
      accessibilityLabel={
        hasCount
          ? `Select several, ${selection.length} selected`
          : 'Select several'
      }
      accessibilitySelected={isSelectingSeveral}
      label={hasCount ? `${selection.length} selected` : 'Select several'}
      onPress={session.toggleSeveral}
      style={styles.chip}
      variant={isSelectingSeveral ? 'selected' : 'passive'}
    />
  );
};

/** What can be done with the selected marks, beside their color and size. */
const SelectedActions = ({ session }: { session: MarksSession }) => {
  const { selected, selection } = session;

  return selection.length > 0 ? (
    <View style={styles.actions}>
      {selected && 'text' in selected ? (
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

/** Beside the colors: a size, or how many marks they are for, and what else to do. */
const SecondRow = ({ session }: { session: MarksSession }) => {
  const { isSelectingSeveral, selection, style, styledKey, tool } = session;
  const hasSelection = selection.length > 0;

  if (session.isFull && !hasSelection) {
    return <Text style={styles.hintText}>{FULL_MESSAGE}</Text>;
  }

  if (isSelectingSeveral) {
    return (
      <View style={[styles.sizeRow, styles.severalRow]}>
        <SeveralChip session={session} />
        <SelectedActions session={session} />
      </View>
    );
  }

  if (styledKey === 'comment') {
    return hasSelection ? (
      <View style={styles.sizeRow}>
        <Text style={[styles.hintText, styles.commentLabel]}>Comment</Text>
        <SelectedActions session={session} />
      </View>
    ) : null;
  }

  return styledKey && style ? (
    <View style={styles.sizeRow}>
      {tool === 'shape' ? <ShapeChoices session={session} /> : null}
      <MarkSizeSlider
        color={style.color}
        onChange={(size, phase) => session.changeStyle({ size }, phase)}
        onDone={session.endStyleDrag}
        size={style.size}
        styleKey={styledKey}
      />
      <SelectedActions session={session} />
    </View>
  ) : null;
};

/**
 * Color and size of the tool in use, or of the selected marks. Where there is
 * neither, it says what the tool does.
 */
export const MarksStyleBar = ({ isCompact, session }: MarksStyleBarProps) => {
  const { isSelectingSeveral, style, styledKey, tool } = session;

  if (!style || !styledKey) {
    return (
      <View style={styles.hint}>
        {tool === 'select' ? <SeveralChip session={session} /> : null}
        <Text style={styles.hintText}>
          {isSelectingSeveral ? SEVERAL_HINT : HINTS[tool]}
        </Text>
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
      <SecondRow session={session} />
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
  chip: {
    minHeight: appTheme.space.touchTarget,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
  },
  hintText: {
    ...appTheme.type.rowMeta,
    flexShrink: 1,
    color: appTheme.colors.textMuted,
  },
  severalRow: {
    justifyContent: 'space-between',
  },
  sizeRow: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
  },
});
