import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../../components/interaction-guard';
import { appTheme } from '../../../../utils/theme';
import type { CommentRow } from './comment-rows-model';

type CommentRowsProps = {
  onChoose: (row: CommentRow) => void;
  rows: readonly CommentRow[];
};

const TEXT_LINES = 2;

/** Comments to jump to, each with its pin's color and its place. */
export const CommentRows = ({ onChoose, rows }: CommentRowsProps) =>
  rows.map((row) => (
    <Pressable
      accessibilityLabel={`Go to comment: ${row.text}, ${row.detail}`}
      accessibilityRole="button"
      {...interactionGuardProps}
      key={row.id}
      onPress={() => onChoose(row)}
      style={({ pressed }) => [
        styles.row,
        buttonInteractionGuardStyle,
        pressed ? styles.pressed : undefined,
      ]}
    >
      <View style={[styles.pin, { backgroundColor: row.color }]} />
      <View style={styles.words}>
        <Text numberOfLines={TEXT_LINES} style={styles.text}>
          {row.text}
        </Text>
        <Text style={styles.detail}>{row.detail}</Text>
      </View>
    </Pressable>
  ));

const PIN_SIZE = 12;
// Level with the first line of text.
const PIN_OFFSET = 4;

const styles = StyleSheet.create({
  detail: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
  },
  pin: {
    width: PIN_SIZE,
    height: PIN_SIZE,
    marginTop: PIN_OFFSET,
    borderWidth: 1,
    borderColor: appTheme.colors.icon,
    borderRadius: appTheme.radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    gap: appTheme.space.sm,
    minHeight: appTheme.space.touchTarget,
    paddingVertical: appTheme.space.xs,
  },
  text: {
    ...appTheme.type.body,
    color: appTheme.colors.text,
  },
  words: {
    flex: 1,
    gap: appTheme.space.xxs,
  },
});
