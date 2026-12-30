import { Modal, type ModalProps } from 'react-native';

import { useBackDismiss } from '../back-stack/use-back-dismiss';
import type { VideoSurfaceKind } from '../floating-video/floating-video-model';
import { useVideoSurface } from '../floating-video/use-video-surface';
import { useReduceMotion } from '../use-reduce-motion';
import { resolveModalAnimation } from '../use-reduce-motion/modal-animation';

export type MotionModalProps = ModalProps & {
  /**
   * How it leaves room for a small video that plays: by default a see-through
   * modal is a sheet or dialog under the video, and an opaque one a viewer.
   */
  videoSurface?: VideoSurfaceKind;
};

/**
 * A React Native `Modal` whose slide or fade is dropped when the person asked
 * the system for less motion, so every sheet and dialog opens and closes at
 * once under `prefers-reduced-motion`. Use it in place of `Modal`.
 */
export const MotionModal = ({
  animationType,
  videoSurface,
  ...props
}: MotionModalProps) => {
  const reduceMotion = useReduceMotion();
  const { onRequestClose, transparent, visible = true } = props;

  useVideoSurface(
    visible ? (videoSurface ?? (transparent ? 'sheet' : 'viewer')) : null,
  );

  // On the web the browser's Back closes an open modal like Escape does.
  useBackDismiss(visible && onRequestClose !== undefined, () => {
    onRequestClose?.({} as Parameters<NonNullable<typeof onRequestClose>>[0]);
  });

  return (
    <Modal
      {...props}
      animationType={resolveModalAnimation(animationType, reduceMotion)}
    />
  );
};
