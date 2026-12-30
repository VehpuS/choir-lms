import { StyleSheet, View } from 'react-native';

import { resolveToastBottom } from '../../components/floating-video/floating-video-model';
import { useFloatingVideo } from '../../components/floating-video/floating-video-store';
import type { LibraryFilesSuccessFeedback } from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback';
import { LibraryFilesSuccessFeedbackCard } from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback-card';
import { appTheme } from '../../utils/theme';

// Clears the create button's corner, so the toast covers no header or control.
const SUCCESS_TOAST_BOTTOM_OFFSET = 76;
const TOAST_ROOM = 120;

type LibrarySuccessToastProps = {
  feedback: LibraryFilesSuccessFeedback | null;
  onBlur: () => void;
  onDismiss: () => void;
  onFocus: () => void;
  onOpenFolder: (folderId: string) => void;
};

// A bottom toast above the dock: it covers no header or control and shows in
// every Library view (task 8.71).
export const LibrarySuccessToast = ({
  feedback,
  onBlur,
  onDismiss,
  onFocus,
  onOpenFolder,
}: LibrarySuccessToastProps) => {
  const videoBottom = useFloatingVideo((state) => state.cornerBottom);
  const bottom = resolveToastBottom({
    toastBottom: SUCCESS_TOAST_BOTTOM_OFFSET,
    toastRoom: TOAST_ROOM,
    videoBottom,
  });

  return feedback ? (
    <View pointerEvents="box-none" style={[styles.toast, { bottom }]}>
      <LibraryFilesSuccessFeedbackCard
        feedback={feedback}
        onBlur={onBlur}
        onDismiss={onDismiss}
        onFocus={onFocus}
        onOpenFolder={onOpenFolder}
      />
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: appTheme.space.lg,
    right: appTheme.space.lg,
    zIndex: 20,
  },
});
