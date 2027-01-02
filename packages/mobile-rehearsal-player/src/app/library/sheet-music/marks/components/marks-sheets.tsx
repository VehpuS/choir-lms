import {
  MAX_MARK_COMMENT_LENGTH,
  MAX_MARK_TEXT_LENGTH,
} from '@org/audio-library-models';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import { BottomSheetSurface } from '../../../components/bottom-sheet-surface';
import { OptionsMenuSheet } from '../../../components/options-menu-sheet';
import { SAVE_COPY_LABEL } from '../../marked-copy/marked-copy-model';
import type { MarksSession } from '../session/use-marks-session';
import type { MarksSheetState } from '../session/use-marks-sheet';

const TEXT_COPY = {
  comment: {
    label: 'Comment',
    limit: MAX_MARK_COMMENT_LENGTH,
    placeholder: 'What to remember here',
    removeLabel: 'Remove comment',
    title: 'Comment',
  },
  text: {
    label: 'Text',
    limit: MAX_MARK_TEXT_LENGTH,
    placeholder: 'Shown on the score',
    removeLabel: 'Remove text',
    title: 'Text on the score',
  },
} as const;

type TextSheetState = Extract<MarksSheetState, { kind: 'add' | 'edit' }>;

/** Types a text or comment, or changes one. */
const MarkTextSheet = ({
  session,
  sheet,
}: {
  session: MarksSession;
  sheet: TextSheetState;
}) => {
  const isNew = sheet.kind === 'add';
  const kind = isNew ? sheet.markKind : sheet.mark.kind;
  const copy = TEXT_COPY[kind];
  const [value, setValue] = useState(isNew ? '' : sheet.mark.text);
  const isEmpty = value.trim().length === 0;
  const save = () => session.saveText(value);

  return (
    <BottomSheetSurface
      footer={
        <>
          <View style={styles.actions}>
            <OutlinedActionButton
              fill
              label="Cancel"
              onPress={session.closeSheet}
            />
            <OutlinedActionButton
              disabled={isEmpty}
              fill
              label={isNew ? 'Add' : 'Save'}
              onPress={save}
              variant="accent"
            />
          </View>
          {isNew ? null : (
            <OutlinedActionButton
              label={copy.removeLabel}
              onPress={session.removeEdited}
              variant="destructive"
            />
          )}
        </>
      }
      isVisible
      onClose={session.closeSheet}
      title={copy.title}
    >
      <TextInput
        accessibilityLabel={copy.label}
        autoFocus
        maxLength={copy.limit}
        multiline={kind === 'comment'}
        onChangeText={setValue}
        onSubmitEditing={kind === 'text' && !isEmpty ? save : undefined}
        placeholder={copy.placeholder}
        placeholderTextColor={appTheme.colors.textFaint}
        returnKeyType={kind === 'text' ? 'done' : undefined}
        style={[styles.field, kind === 'comment' ? styles.fieldTall : null]}
        value={value}
      />
    </BottomSheetSurface>
  );
};

/** A comment's words, opened from its pin while reading. */
const CommentSheet = ({
  session,
  text,
}: {
  session: MarksSession;
  text: string;
}) => (
  <BottomSheetSurface
    footer={
      <View style={styles.actions}>
        <OutlinedActionButton
          fill
          icon="pencil-outline"
          label="Edit"
          onPress={session.edit}
        />
        <OutlinedActionButton
          fill
          label="Done"
          onPress={session.closeSheet}
          variant="accent"
        />
      </View>
    }
    isVisible
    onClose={session.closeSheet}
    title="Comment"
  >
    <ScrollView style={[darkScrollbarStyle, styles.comment]}>
      <Text selectable style={styles.commentText}>
        {text}
      </Text>
    </ScrollView>
  </BottomSheetSurface>
);

type MarksSheetsProps = {
  /** Opens the list of comments, wherever this document has its jumps. */
  onOpenComments: (() => void) | undefined;
  /** Opens `Save a copy with marks`; undefined where no copy can be made. */
  onSaveCopy: (() => void) | undefined;
  session: MarksSession;
};

const MarksMenuSheet = ({
  onOpenComments,
  onSaveCopy,
  session,
}: MarksSheetsProps) => (
  <OptionsMenuSheet
    actions={[
      {
        disabled: session.comments.length === 0 || !onOpenComments,
        icon: 'comment-text',
        id: 'comments',
        label: 'All comments',
        meta: `${session.comments.length}`,
        onPress: () => {
          session.closeSheet();
          onOpenComments?.();
        },
      },
      ...(onSaveCopy
        ? [
            {
              id: 'save-copy',
              label: SAVE_COPY_LABEL,
              onPress: () => {
                session.closeSheet();
                onSaveCopy();
              },
            },
          ]
        : []),
      {
        id: 'hide',
        label: session.isHidden
          ? 'Show marks while reading'
          : 'Hide marks while reading',
        onPress: () => {
          session.setHidden(!session.isHidden);
          session.closeSheet();
        },
      },
      {
        disabled: !session.hasMarks,
        id: 'remove-all',
        label: 'Remove all marks',
        meta: session.hasMarks ? 'Undo brings them back' : undefined,
        onPress: session.removeAll,
        tone: 'destructive',
      },
    ]}
    isVisible
    onClose={session.closeSheet}
    title="Marks"
  />
);

/** Whatever the marks have open over the score. */
export const MarksSheets = ({
  onOpenComments,
  onSaveCopy,
  session,
}: MarksSheetsProps) => {
  const { sheet } = session;

  if (!sheet) {
    return null;
  }

  if (sheet.kind === 'menu') {
    return (
      <MarksMenuSheet
        onOpenComments={onOpenComments}
        onSaveCopy={onSaveCopy}
        session={session}
      />
    );
  }

  return sheet.kind === 'read' ? (
    <CommentSheet session={session} text={sheet.mark.text} />
  ) : (
    <MarkTextSheet
      key={sheet.kind === 'edit' ? sheet.mark.id : 'new'}
      session={session}
      sheet={sheet}
    />
  );
};

const FIELD_FONT_SIZE = 16;
const COMMENT_FIELD_HEIGHT = 110;
const COMMENT_MAX_HEIGHT = 320;

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  comment: {
    maxHeight: COMMENT_MAX_HEIGHT,
  },
  commentText: {
    ...appTheme.type.body,
    color: appTheme.colors.text,
  },
  field: {
    // An iPhone zooms the page into a field with smaller letters.
    fontSize: FIELD_FONT_SIZE,
    minHeight: appTheme.space.touchTarget,
    paddingHorizontal: appTheme.space.md,
    paddingVertical: appTheme.space.sm,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    color: appTheme.colors.text,
    backgroundColor: appTheme.colors.surface,
  },
  fieldTall: {
    height: COMMENT_FIELD_HEIGHT,
    textAlignVertical: 'top',
  },
});
