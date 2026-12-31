import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { darkScrollbarStyle } from '../../components/dark-scrollbar';
import { FeedbackCard } from '../../library/components/feedback-card';
import { SectionHeading } from '../../library/components/section-heading';
import type { DriveBasketGroup } from '../../library/drive/utils/drive-basket-model';
import type { DriveImportMode } from '../../library/saved-rehearsal-library/drive-import-planner';
import type { DriveImportReviewSummary } from '../../library/saved-rehearsal-library/drive-import-status';
import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import { appTheme } from '../../utils/theme';
import { BasketSection } from './basket-section';
import { buildDriveImportReviewSummaryRows } from './drive-import-review-model';
import { ImportCountRows } from './import-count-rows';
import { ImportProgressSection } from './import-progress-section';
import { ModePickerSection } from './mode-picker-section';
import {
  getDriveImportReviewSummaryCopy,
  getDriveImportReviewSummaryStatusCopy,
} from './screen-copy';

export type ReviewDetailsProps = {
  basketGroups: readonly DriveBasketGroup[];
  driveImportState: DriveImportControllerState;
  hasFolderSelection: boolean;
  mode: DriveImportMode;
  onRemove: (resultId: string) => void;
  onSelectMode: (mode: DriveImportMode) => void;
};

/**
 * Everything the import will do and is made of: the counts, how folders are
 * kept, and the selected items with their remove buttons.
 */
export const ReviewDetails = ({
  basketGroups,
  driveImportState,
  hasFolderSelection,
  mode,
  onRemove,
  onSelectMode,
}: ReviewDetailsProps) => (
  <ScrollView
    contentContainerStyle={styles.content}
    style={[darkScrollbarStyle, styles.scroll]}
  >
    <SummarySection driveImportState={driveImportState} />
    {hasFolderSelection ? (
      <ModePickerSection mode={mode} onSelectMode={onSelectMode} />
    ) : null}
    <BasketSection groups={basketGroups} onRemove={onRemove} />
  </ScrollView>
);

const SummarySection = ({
  driveImportState,
}: Pick<ReviewDetailsProps, 'driveImportState'>) => {
  const reviewSummary =
    driveImportState.status === 'review'
      ? driveImportState.reviewSummary
      : null;
  const [lastSummary, setLastSummary] =
    useState<DriveImportReviewSummary | null>(reviewSummary);

  useEffect(() => {
    if (reviewSummary) {
      setLastSummary(reviewSummary);
    }
  }, [reviewSummary]);

  if (driveImportState.status === 'error') {
    return (
      <FeedbackCard
        message={driveImportState.message}
        title={getDriveImportReviewSummaryStatusCopy('error')}
        tone="error"
      />
    );
  }

  const shown = reviewSummary ?? lastSummary;

  if (!shown) {
    return driveImportState.status === 'preparing' ? (
      <ImportProgressSection progress={driveImportState.progress} />
    ) : null;
  }

  // While a change is planned the last counts stay, dimmed, so the controls
  // under them do not jump away from the finger that pressed them.
  return (
    <View
      aria-busy={!reviewSummary}
      style={[styles.section, !reviewSummary && styles.outdated]}
    >
      <SectionHeading eyebrow={getDriveImportReviewSummaryCopy().title} />
      <ImportCountRows rows={buildDriveImportReviewSummaryRows(shown)} />
    </View>
  );
};

const OUTDATED_OPACITY = 0.5;

const styles = StyleSheet.create({
  content: {
    gap: appTheme.space.xl,
    paddingBottom: appTheme.space.md,
  },
  outdated: {
    opacity: OUTDATED_OPACITY,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  section: {
    gap: appTheme.space.xs,
  },
});
