import { StyleSheet, View } from 'react-native';

import type { useScopedSuccessAcknowledgment } from '../../components/scoped-success-acknowledgment/use-scoped-success-acknowledgment';
import type { DriveSaveTo } from '../../library/saved-rehearsal-library/use-drive-save-to';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';
import { DriveTrackSavedFeedbackCard } from './drive-track-saved-feedback-card';
import {
  createDriveTrackSavedToFolderFeedback,
  type DriveTrackSavedFeedback,
} from './drive-track-saved-feedback';
import { SaveToSheet } from './save-to-sheet';
import { useAddQuickMove } from './use-add-quick-move';

type AddSavedFeedbackProps = {
  acknowledgment: ReturnType<
    typeof useScopedSuccessAcknowledgment<DriveTrackSavedFeedback>
  >;
  files: UseLibraryFilesResult;
  onOpenLibraryFolder: (folderId: string) => void;
  saveTo: DriveSaveTo;
};

/** Add's `Saved to library` card, the quick move it opens, and `Save to…`. */
export const AddSavedFeedback = ({
  acknowledgment,
  files,
  onOpenLibraryFolder,
  saveTo,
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
      <SaveToSheet
        files={files}
        onSaved={(folder, track) => {
          // Shown after the save's own `Saved to library`, so it names the folder.
          acknowledgment.show(
            createDriveTrackSavedToFolderFeedback({
              folder,
              trackId: track.id,
              trackName: track.name,
            }),
          );
        }}
        saveTo={saveTo}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
  },
});
