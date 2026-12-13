import { Dimensions } from 'react-native';

/** A phone-sized window, tall enough for every control to show. */
export const TEST_TALL_WINDOW = { height: 844, width: 390 };

/**
 * Under node, react-native-web has no window, so `useWindowDimensions` reports
 * zero and layouts take their smallest form. This sets the size components
 * read; call it before rendering (it emits no change event).
 */
export const setTestWindowSize = ({
  height,
  width,
}: {
  height: number;
  width: number;
}) => {
  const size = { fontScale: 1, height, scale: 1, width };

  Dimensions.set({ screen: size, window: size });
};
