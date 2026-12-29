import { useEffect, useRef, type RefObject } from 'react';
import type { View } from 'react-native';

type FocusableElement = { focus?: () => void };

// Moves keyboard and screen-reader focus into an overlay that has just
// opened, so it does not stay on the page underneath. On react-native-web a
// `View` ref is the DOM element, which needs `tabIndex={-1}` to take focus.
// `isEnabled` is read on mount only.
export const useFocusOnMount = (
  ref: RefObject<View | null>,
  isEnabled = true,
) => {
  const shouldFocus = useRef(isEnabled);

  useEffect(() => {
    if (!shouldFocus.current) {
      return;
    }

    (ref.current as unknown as FocusableElement | null)?.focus?.();
  }, [ref]);
};
