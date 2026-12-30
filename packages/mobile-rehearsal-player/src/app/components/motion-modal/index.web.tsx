import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View, type ModalProps } from 'react-native';

import { useBackDismiss } from '../back-stack/use-back-dismiss';
import type { VideoSurfaceKind } from '../floating-video/floating-video-model';
import { useVideoSurface } from '../floating-video/use-video-surface';
import { useReduceMotion } from '../use-reduce-motion';
import { resolveModalAnimation } from '../use-reduce-motion/modal-animation';
import {
  getModalEnterAnimation,
  getModalExitAnimation,
  type ModalMotion,
} from './modal-motion';

// react-native-web makes a Modal the active one (the one whose focus trap
// holds focus) only when its opening animation ends. A sheet opened while
// another is still animating in then lost focus to it: the lower sheet became
// active last and pulled focus back (unified-folder-browser F.5). So on the
// web the Modal itself opens and closes at once, which activates it in the
// order modals open, and the fade or slide runs here instead.
const OPAQUE_BACKGROUND = 'white';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// `useReduceMotion` reads the setting after the first render, and the content
// animates in as it mounts, so the preference is read here directly then.
type MediaQueryScope = {
  matchMedia?: (query: string) => { matches: boolean };
};

const prefersReducedMotion = () =>
  (globalThis as MediaQueryScope).matchMedia?.(REDUCED_MOTION_QUERY).matches ===
  true;

// The part of the web element the motion needs (Web Animations).
type AnimatableElement = {
  animate: (
    keyframes: ModalMotion['keyframes'],
    options: ModalMotion['options'],
  ) => { cancel: () => void; finished: Promise<unknown> };
};

export type MotionModalProps = ModalProps & {
  /**
   * How it leaves room for a small video that plays: by default a see-through
   * modal is a sheet or dialog under the video, and an opaque one a viewer.
   */
  videoSurface?: VideoSurfaceKind;
};

/**
 * The web `MotionModal`: the same API as on native, with the motion dropped
 * under `prefers-reduced-motion`, the browser's Back closing it like Escape,
 * and a focus trap that is active from the moment it opens.
 */
export const MotionModal = ({
  animationType,
  children,
  transparent,
  videoSurface,
  visible = true,
  ...props
}: MotionModalProps) => {
  const reduceMotion = useReduceMotion();
  const animation = resolveModalAnimation(animationType, reduceMotion);
  const { onRequestClose } = props;
  const [isClosing, setIsClosing] = useState(false);
  const contentRef = useRef<AnimatableElement | null>(null);
  const wasVisible = useRef(visible);

  useVideoSurface(
    visible ? (videoSurface ?? (transparent ? 'sheet' : 'viewer')) : null,
  );

  useBackDismiss(visible && onRequestClose !== undefined, () => {
    onRequestClose?.({} as Parameters<NonNullable<typeof onRequestClose>>[0]);
  });

  // The content mounts when the modal opens, so that is when it animates in.
  const attachContent = useCallback(
    (node: View | null) => {
      const element = node as unknown as AnimatableElement | null;
      const enter = getModalEnterAnimation(animation);

      contentRef.current = element;

      if (element && enter && !prefersReducedMotion()) {
        element.animate(enter.keyframes, enter.options);
      }
    },
    [animation],
  );

  // Hidden through `visible`: stay open while the content animates out.
  useEffect(() => {
    const element = contentRef.current;
    const exit = getModalExitAnimation(animation);
    const isHiding = wasVisible.current && !visible;

    wasVisible.current = visible;

    if (!isHiding || !element || !exit) {
      return;
    }

    setIsClosing(true);
    const running = element.animate(exit.keyframes, exit.options);
    const finish = () => setIsClosing(false);

    running.finished.then(finish, finish);

    return () => running.cancel();
  }, [animation, visible]);

  return (
    <Modal
      {...props}
      animationType="none"
      transparent
      visible={visible || isClosing}
    >
      <View
        pointerEvents={isClosing ? 'none' : 'auto'}
        ref={attachContent}
        style={[
          styles.content,
          transparent ? null : { backgroundColor: OPAQUE_BACKGROUND },
        ]}
      >
        {children}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
});
