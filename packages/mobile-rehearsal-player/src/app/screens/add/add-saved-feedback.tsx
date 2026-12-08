import { StyleSheet, View } from 'react-native';

import type { useScopedSuccessAcknowledgment } from '../../components/scoped-success-acknowledgment/use-scoped-success-acknowledgment';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';
import { DriveTrackSavedFeedbackCard } from './drive-track-saved-feedback-card';
import type { DriveTrackSavedFeedback } from './drive-track-saved-feedback';
import { useAddQuickMove } from './use-add-quick-move';

type AddSavedFeedbackProps = {
  acknowledgment: ReturnType<
    typeof useScopedSuccessAcknowledgment<DriveTrackSavedFeedback>
  >;
  files: UseLibraryFilesResult;
  onOpenLibraryFolder: (folderId: string) => void;
};

/** Add's `Saved to library` card and the quick move it opens. */
export const AddSavedFeedback = ({
  acknowledgment,
  files,
  onOpenLibraryFolder,
}: AddSavedFeedbackProps) => {
  const quickMove = useAddQuickMove({
    files,
    onOpenLibraryFolder,
    showFeedback: acknowledgment.show,
  });
  const feedback = acknowledgment.acknowledgment;

  return (
    <>
      {feedback ? (
        <View style={styles.card}>
          <DriveTrackSavedFeedbackCard
            feedback={feedback}
            onBlur={acknowledgment.onBlur}
            onDismiss={acknowledgment.dismiss}
            onFocus={acknowledgment.onFocus}
            onMove={() => quickMove.move(feedback)}
            onOpen={() => quickMove.open(feedback)}
          />
        </View>
      ) : null}
      {quickMove.sheet}
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
  },
});
