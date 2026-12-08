import type { ModalProps } from 'react-native';

export type ModalKeyframe = Record<string, number | string>;

export type ModalMotion = {
  keyframes: ModalKeyframe[];
  options: { duration: number; easing: string; fill?: 'forwards' };
};

// The timings react-native-web's own Modal animation uses, so the web modals
// move as they did before they animated themselves.
const DURATION_MS = 250;
const ENTER_EASING = 'cubic-bezier(0.215, 0.61, 0.355, 1)';
const EXIT_EASING = 'cubic-bezier(0.47, 0, 0.745, 0.715)';

const SHOWN_KEYFRAMES: Record<'fade' | 'slide', ModalKeyframe[]> = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  slide: [{ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' }],
};

const getShownKeyframes = (animation: ModalProps['animationType']) =>
  animation === 'fade' || animation === 'slide'
    ? SHOWN_KEYFRAMES[animation]
    : null;

/** How a web modal's content comes in; null when it opens at once. */
export const getModalEnterAnimation = (
  animation: ModalProps['animationType'],
): ModalMotion | null => {
  const keyframes = getShownKeyframes(animation);

  return keyframes
    ? { keyframes, options: { duration: DURATION_MS, easing: ENTER_EASING } }
    : null;
};

/**
 * How it goes out: the same motion reversed, held at its end so the content
 * does not flash back before the modal closes.
 */
export const getModalExitAnimation = (
  animation: ModalProps['animationType'],
): ModalMotion | null => {
  const keyframes = getShownKeyframes(animation);

  return keyframes
    ? {
        keyframes: [...keyframes].reverse(),
        options: {
          duration: DURATION_MS,
          easing: EXIT_EASING,
          fill: 'forwards',
        },
      }
    : null;
};
