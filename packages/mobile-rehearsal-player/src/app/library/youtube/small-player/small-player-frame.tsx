import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  FLOATING_VIDEO_GAP,
  FLOATING_VIDEO_HEIGHT,
  FLOATING_VIDEO_STRIP_WIDTH,
  getFloatingVideoWidth,
} from '../../../components/floating-video/floating-video-model';
import { AppIcon } from '../../../components/app-icon';
import { SurfaceIconButton } from '../../../components/surface-icon-button';
import { appTheme } from '../../../utils/theme';
import { useYouTubeSlot } from '../player/use-youtube-slot';

export const SMALL_PLAYER_COPY = {
  close: 'Close the video',
  move: 'Move the video',
  name: 'Small video player',
  open: 'Open the full player',
} as const;

const GRIP_ICON_SIZE = 22;
const BUTTON_ICON_SIZE = 18;

export type SmallPlayerFrameProps = {
  /** Pointer and key handlers for the grip; none where it cannot be moved. */
  gripHandlers?: object;
  isOverModals?: boolean;
  onClose: () => void;
  onOpenFullPlayer: () => void;
  /** One of `YOUTUBE_CLAIM_PRIORITY`. */
  priority: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The small player: the slot YouTube's player is laid over, and beside it (the
 * rules allow nothing on the video itself) a strip of buttons.
 */
export const SmallPlayerFrame = ({
  gripHandlers,
  isOverModals = false,
  onClose,
  onOpenFullPlayer,
  priority,
  style,
}: SmallPlayerFrameProps) => {
  const slotRef = useYouTubeSlot({ isActive: true, isOverModals, priority });
  const width = getFloatingVideoWidth(useWindowDimensions());

  return (
    <View
      accessibilityLabel={SMALL_PLAYER_COPY.name}
      pointerEvents="auto"
      role="group"
      style={[styles.frame, style]}
      testID="youtube-small-player"
    >
      <View ref={slotRef} style={[styles.slot, { width }]} />
      <View style={styles.strip}>
        <SurfaceIconButton
          accessibilityLabel={SMALL_PLAYER_COPY.open}
          icon="arrow-expand"
          onPress={onOpenFullPlayer}
          size={BUTTON_ICON_SIZE}
          style={styles.button}
        />
        {gripHandlers ? (
          <View
            {...gripHandlers}
            accessibilityLabel={SMALL_PLAYER_COPY.move}
            accessibilityRole="button"
            style={styles.grip}
          >
            <AppIcon
              color={appTheme.colors.icon}
              name="drag-vertical"
              size={GRIP_ICON_SIZE}
            />
          </View>
        ) : null}
        <SurfaceIconButton
          accessibilityLabel={SMALL_PLAYER_COPY.close}
          icon="close"
          onPress={onClose}
          size={BUTTON_ICON_SIZE}
          style={styles.button}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    gap: FLOATING_VIDEO_GAP,
  },
  slot: {
    height: FLOATING_VIDEO_HEIGHT,
    borderRadius: 12,
    backgroundColor: appTheme.colors.bgBehindSheet,
  },
  strip: {
    ...appTheme.elevation.raised,
    width: FLOATING_VIDEO_STRIP_WIDTH,
    height: FLOATING_VIDEO_HEIGHT,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    backgroundColor: appTheme.colors.surface,
  },
  // The strip has the outline, so its buttons have none.
  button: { borderWidth: 0 },
  // The grip owns its pointers: a drag must not pan or select text.
  grip: {
    alignItems: 'center',
    alignSelf: 'stretch',
    cursor: 'grab',
    flex: 1,
    justifyContent: 'center',
    touchAction: 'none',
    userSelect: 'none',
  } as never,
});
