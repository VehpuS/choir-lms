import { Fragment, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../components/outlined-action-button';
import { FeedbackCard } from '../../library/components/feedback-card';
import type {
  DriveImportCompletionSummary,
  DriveImportOutcome,
} from '../../library/saved-rehearsal-library/drive-import-status';
import type { LibraryFilesSuccessFeedback } from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback';
import { LibraryFilesSuccessFeedbackCard } from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback-card';
import { appTheme } from '../../utils/theme';
import {
  buildDriveImportCompletionSummaryRows,
  canRetryDriveImportCompletion,
  getDriveImportCompletionStatusCopy,
  getDriveImportCompletionTone,
  getDriveImportRetryLabel,
  getFailedDriveImportOutcomes,
} from './drive-import-progress-model';
import { ImportCountRows } from './import-count-rows';
import type { ImportQuickMoveAction } from './use-import-quick-move';

const { colors, space } = appTheme;
// The completion stays until the review is left, so its move feedback has no
// auto-dismiss timer to pause.
const noop = () => undefined;

type ImportCompletionSectionProps = {
  /** Where `Move N items…` sent the imported items, with `Open` and `Undo`. */
  moveFeedback?: LibraryFilesSuccessFeedback | null;
  /** `Move N items…` while the import's top-level items are still in place. */
  moveAction?: ImportQuickMoveAction;
  onDismissMoveFeedback?: () => void;
  onOpenFolder?: (folderId: string) => void;
  onRetryFailed: () => void;
  outcomes: readonly DriveImportOutcome[];
  summary: DriveImportCompletionSummary;
};

// Completion (design Decision 8): the outcome as a toned status card like 1e's
// save acknowledgment, per-outcome counts, an expandable list of failed items
// with their reasons, and `Retry failed` (`Resume import` after a cancel) as the accent-outlined primary.
export const ImportCompletionSection = ({
  moveAction,
  moveFeedback,
  onDismissMoveFeedback = noop,
  onOpenFolder = noop,
  onRetryFailed,
  outcomes,
  summary,
}: ImportCompletionSectionProps) => {
  const [isFailedListExpanded, setIsFailedListExpanded] = useState(false);
  const statusCopy = getDriveImportCompletionStatusCopy(summary.status);
  const failedOutcomes = getFailedDriveImportOutcomes(outcomes);

  return (
    <View style={styles.section}>
      <FeedbackCard
        message={statusCopy.description}
        title={statusCopy.title}
        tone={getDriveImportCompletionTone(summary.status)}
      />
      <ImportCountRows rows={buildDriveImportCompletionSummaryRows(summary)} />
      {moveFeedback ? (
        <LibraryFilesSuccessFeedbackCard
          feedback={moveFeedback}
          onBlur={noop}
          onDismiss={onDismissMoveFeedback}
          onFocus={noop}
          onOpenFolder={onOpenFolder}
        />
      ) : null}
      {moveAction ? (
        <OutlinedActionButton
          label={moveAction.label}
          onPress={moveAction.onPress}
          style={styles.moveAction}
        />
      ) : null}
      {failedOutcomes.length > 0 ? (
        <View style={styles.failedSection}>
          <OutlinedActionButton
            icon={isFailedListExpanded ? 'chevron-up' : 'chevron-down'}
            label={
              isFailedListExpanded
                ? 'Hide failed items'
                : `Show failed items (${failedOutcomes.length})`
            }
            onPress={() => setIsFailedListExpanded((current) => !current)}
            style={styles.failedToggle}
          />
          {isFailedListExpanded ? (
            <View>
              {failedOutcomes.map((outcome, index) => (
                <Fragment key={outcome.itemId}>
                  {index > 0 ? <View style={styles.separator} /> : null}
                  <View style={styles.failedItem}>
                    <Text style={styles.failedItemName}>
                      {outcome.itemName}
                    </Text>
                    <Text style={styles.failedItemMessage}>
                      {outcome.errorMessage}
                    </Text>
                  </View>
                </Fragment>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {canRetryDriveImportCompletion(summary) ? (
        <OutlinedActionButton
          label={getDriveImportRetryLabel(summary.status)}
          onPress={onRetryFailed}
          variant="accent"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  failedItem: {
    gap: 2,
    paddingVertical: space.xs,
  },
  failedItemMessage: {
    ...appTheme.type.rowMeta,
    color: colors.danger,
  },
  failedItemName: {
    ...appTheme.type.rowTitle,
    color: colors.text,
  },
  failedSection: {
    gap: space.xs,
  },
  failedToggle: {
    alignSelf: 'flex-start',
  },
  moveAction: {
    alignSelf: 'flex-start',
  },
  section: {
    gap: space.md,
  },
  separator: {
    height: 1,
    backgroundColor: colors.hairline,
  },
});
