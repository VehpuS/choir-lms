import { View } from 'react-native';

import {
  FLOATING_VIDEO_HEIGHT,
  FLOATING_VIDEO_MARGIN,
} from './floating-video-model';
import { useFloatingVideo } from './floating-video-store';

const SPACER = { height: FLOATING_VIDEO_HEIGHT + FLOATING_VIDEO_MARGIN };

/**
 * Goes last in a scrolling screen: while the small player sits in the corner,
 * it adds the room to scroll the last rows clear of it.
 */
export const FloatingVideoSpacer = () => {
  const isInCorner = useFloatingVideo((state) => state.cornerBottom !== null);

  return isInCorner ? <View style={SPACER} /> : null;
};
