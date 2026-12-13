import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import type { FolderPickerCommit } from '../model/destination-rules';

type FolderPickerFooterProps = {
  /** Omitted in `pick-item`, which commits by choosing a row. */
  commit?: FolderPickerCommit;
  isBusy?: boolean;
  /** What choosing does, shown over the actions unless a refusal says why not. */
  note?: string;
  onCancel: () => void;
  onCommit?: () => void;
  /** Shown when the source can make folders. */
  onNewFolder?: () => void;
};

/**
 * The pinned actions: `<Verb> here` for the folder shown, with why it cannot
 * be chosen when refused, `Cancel`, and `New folder` when the source can make
 * one (design Decisions 3 and 5).
 */
export const FolderPickerFooter = ({
  commit,
  isBusy = false,
  note,
  onCancel,
  onCommit,
  onNewFolder,
}: FolderPickerFooterProps) => {
  return (
    <View style={styles.stack}>
      {commit?.reason ? (
        <Text accessibilityLiveRegion="polite" style={styles.reason}>
          {commit.reason}
        </Text>
      ) : note ? (
        <Text style={styles.reason}>{note}</Text>
      ) : null}
      {onNewFolder ? (
        <OutlinedActionButton
          disabled={isBusy}
          icon="folder-plus-outline"
          label="New folder"
          onPress={onNewFolder}
        />
      ) : null}
      <View style={styles.row}>
        {/* Cancel keeps its own width so `Move here (current folder)` fits. */}
        <OutlinedActionButton
          disabled={isBusy}
          fill={!commit}
          label="Cancel"
          onPress={onCancel}
        />
        {commit && onCommit ? (
          <OutlinedActionButton
            accessibilityHint={commit.reason}
            accessibilityLabel={commit.accessibilityLabel}
            disabled={commit.isDisabled}
            fill
            isBusy={isBusy}
            label={commit.label}
            onPress={onCommit}
            variant="accent"
          />
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  reason: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  stack: {
    gap: appTheme.space.sm,
  },
});
