import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ModalProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useVideoRoomAboveSheet } from '../../../components/floating-video/use-video-surface';
import { useKeyboardInset } from '../../../components/keyboard-safe/use-keyboard-inset';
import { SafeAreaFrame } from '../../../components/safe-area-frame';
import { useLayoutClass } from '../../../routing/shell/layout-class';
import {
  resolveKeyboardAvoidingBehavior,
  resolveModalSurfaceLayout,
  resolveModalSurfaceMaxHeight,
  resolveModalVideoSurface,
  resolveSideSheetSurfaceStyle,
  type ModalSurfacePlacement,
  type ModalSurfacePresentation,
} from './model';
import { MotionModal } from '../../../components/motion-modal';

// The tap-away area is a button for screen readers and keyboards, so it needs
// a name; Escape and the surface's own close control stay the usual ways out.
const BACKDROP_DISMISS_LABEL = 'Dismiss';

type ModalSurfaceBaseProps = {
  backdropColor: string;
  children: ReactNode;
  isVisible: boolean;
  onRequestClose: () => void;
  surfaceStyle?: StyleProp<ViewStyle>;
  animationType?: ModalProps['animationType'];
  dismissOnBackdropPress?: boolean;
  placement?: ModalSurfacePlacement;
  /** `side-sheet` shows a bottom sheet as a full-height panel on the trailing edge. */
  presentation?: ModalSurfacePresentation;
};

export const ModalSurfaceBase = ({
  animationType = 'fade',
  backdropColor,
  children,
  dismissOnBackdropPress = true,
  isVisible,
  onRequestClose,
  placement = 'bottom',
  presentation = 'default',
  surfaceStyle,
}: ModalSurfaceBaseProps) => {
  // On the web the soft keyboard covers the bottom without resizing anything:
  // pad by its height so the surface, and its scroll area, end above it.
  const keyboardInset = useKeyboardInset();
  const videoRoom = useVideoRoomAboveSheet();
  const videoSurface = resolveModalVideoSurface({
    isWideShort: useLayoutClass() === 'wide-short',
    placement,
    presentation,
  });

  if (!isVisible) {
    return null;
  }

  const layout = resolveModalSurfaceLayout(placement, presentation);
  const isSideSheet = presentation === 'side-sheet';

  return (
    <MotionModal
      animationType={animationType}
      onRequestClose={onRequestClose}
      transparent
      videoSurface={videoSurface}
      visible
    >
      <KeyboardAvoidingView
        behavior={resolveKeyboardAvoidingBehavior(Platform.OS)}
        style={[styles.overlay, { backgroundColor: backdropColor }]}
      >
        {/* The backdrop below reaches the screen edges; the surface keeps clear of the safe areas. */}
        <SafeAreaFrame style={styles.frame}>
          {/* The layout's padding sits inside the frame: a padding on the frame itself would replace the inset. */}
          <View
            pointerEvents="box-none"
            style={[
              styles.placement,
              {
                alignItems: layout.alignItems,
                justifyContent: layout.justifyContent,
                padding: layout.padding,
                paddingBottom: Number(layout.padding ?? 0) + keyboardInset,
                // The surface ends below a small video that plays.
                paddingTop:
                  Number(layout.padding ?? 0) +
                  (videoSurface === 'sheet' ? videoRoom : 0),
              },
            ]}
          >
            <View
              style={[
                styles.surface,
                {
                  maxHeight: resolveModalSurfaceMaxHeight(
                    placement,
                    presentation,
                  ),
                },
                surfaceStyle,
                isSideSheet ? resolveSideSheetSurfaceStyle() : null,
              ]}
            >
              {children}
            </View>
          </View>
        </SafeAreaFrame>
        {/* After the surface, so a modal's focus trap (on the web) starts in the
            surface rather than on this button, where Enter would close it; it
            stays underneath by its z-index. */}
        {dismissOnBackdropPress ? (
          <Pressable
            accessibilityLabel={BACKDROP_DISMISS_LABEL}
            accessibilityRole="button"
            onPress={onRequestClose}
            style={styles.backdrop}
          />
        ) : null}
      </KeyboardAvoidingView>
    </MotionModal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  frame: {
    zIndex: 1,
  },
  overlay: {
    flex: 1,
  },
  placement: {
    flex: 1,
  },
  surface: {
    zIndex: 1,
  },
});
