import { StyleSheet, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import { FeedbackCard } from '../../feedback-card';
import type {
  FolderPickerIssue,
  FolderPickerRecovery,
} from '../model/folder-picker-flow';
import type { FolderBrowserCreateFolderIssue } from '../model/types';

type FolderPickerConflictCardProps = {
  isBusy: boolean;
  issue: FolderPickerIssue;
  onDismiss: () => void;
  onRecover?: () => void;
  recovery?: FolderPickerRecovery;
};

/** A name clash or other refusal above the footer, with its one-tap way out. */
export const FolderPickerConflictCard = ({
  isBusy,
  issue,
  onDismiss,
  onRecover,
  recovery,
}: FolderPickerConflictCardProps) => (
  <FeedbackCard
    footer={
      <View style={styles.row}>
        <OutlinedActionButton
          disabled={isBusy}
          label="Dismiss"
          onPress={onDismiss}
        />
        {recovery && onRecover ? (
          <OutlinedActionButton
            isBusy={isBusy}
            label={recovery.label}
            onPress={onRecover}
            variant="accent"
          />
        ) : null}
      </View>
    }
    message={issue.message}
    size="compact"
    title={issue.title}
    tone="warning"
  />
);

type FolderPickerNewFolderCardProps = {
  folderName: string;
  isCreating: boolean;
  issue?: FolderBrowserCreateFolderIssue;
  name: string;
  onCancel: () => void;
  onChangeName: (name: string) => void;
  onCreate: (name: string) => void;
};

/** Names a new folder inside the one shown; a clash offers the suggested name. */
export const FolderPickerNewFolderCard = ({
  folderName,
  isCreating,
  issue,
  name,
  onCancel,
  onChangeName,
  onCreate,
}: FolderPickerNewFolderCardProps) => {
  const suggestedName = issue?.suggestedName;

  return (
    <FeedbackCard
      footer={
        <View style={styles.stack}>
          <TextInput
            accessibilityLabel="Folder name"
            autoFocus
            editable={!isCreating}
            onChangeText={onChangeName}
            onSubmitEditing={() => onCreate(name)}
            placeholder="Folder name"
            placeholderTextColor={appTheme.colors.textFaint}
            returnKeyType="done"
            style={styles.field}
            value={name}
          />
          <View style={styles.row}>
            <OutlinedActionButton
              disabled={isCreating}
              label="Cancel"
              onPress={onCancel}
            />
            {suggestedName ? (
              <OutlinedActionButton
                disabled={isCreating}
                label={`Use "${suggestedName}"`}
                onPress={() => {
                  onChangeName(suggestedName);
                  onCreate(suggestedName);
                }}
              />
            ) : null}
            <OutlinedActionButton
              disabled={!name.trim()}
              isBusy={isCreating}
              label="Create"
              onPress={() => onCreate(name)}
              variant="accent"
            />
          </View>
        </View>
      }
      message={issue?.message ?? `Inside ${folderName}.`}
      size="compact"
      title={issue?.title ?? 'New folder'}
      tone={issue ? 'warning' : 'neutral'}
    />
  );
};

const styles = StyleSheet.create({
  field: {
    minHeight: appTheme.space.touchTarget,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    paddingHorizontal: appTheme.space.md,
    color: appTheme.colors.text,
    fontSize: appTheme.type.input.fontSize,
    backgroundColor: appTheme.colors.surface,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: appTheme.space.sm,
  },
  stack: {
    gap: appTheme.space.sm,
  },
});
