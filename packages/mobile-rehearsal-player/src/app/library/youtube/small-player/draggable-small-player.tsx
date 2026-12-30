import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  FLOATING_VIDEO_HEIGHT,
  getFloatingFrameWidth,
} from '../../../components/floating-video/floating-video-model';
import { setFloatingVideoCornerBottom } from '../../../components/floating-video/floating-video-store';
import {
  clampCardOffset,
  dragCardOffset,
  type CardOffset,
} from '../../practice-tools/practice-tools-card/card-position-model';
import { useCardDrag } from '../../practice-tools/practice-tools-card/use-card-drag';
import {
  SmallPlayerFrame,
  type SmallPlayerFrameProps,
} from './small-player-frame';
import {
  setSmallPlayerOffset,
  useSmallPlayerOffset,
  type SmallPlayerPlace,
} from './small-player-offsets';
import { PendingClaim, WaitingClaim } from './slotless-claims';

/** From the edges of the area until it is dragged. */
const START_MARGIN = 12;
const KEY_STEP = 20;
const KEY_MOVES: Record<string, { x: number; y: number }> = {
  ArrowDown: { x: 0, y: KEY_STEP },
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
};

type KeyPress = {
  key?: string;
  nativeEvent?: { key?: string };
  preventDefault?: () => void;
};

type DraggableSmallPlayerProps = Omit<
  SmallPlayerFrameProps,
  'gripHandlers' | 'style'
> & {
  place: SmallPlayerPlace;
  /** Starts at the top instead of the bottom. */
  startsAtTop?: boolean;
};

/**
 * The small player in the area around it: at the bottom left until it is
 * dragged by its grip or moved with the arrow keys, and always whole inside.
 */
export const DraggableSmallPlayer = ({
  place,
  startsAtTop = false,
  ...frameProps
}: DraggableSmallPlayerProps) => {
  const [area, setArea] = useState({ height: 0, width: 0 });
  const frame = {
    height: FLOATING_VIDEO_HEIGHT,
    width: getFloatingFrameWidth(useWindowDimensions()),
  };
  const dragged = useSmallPlayerOffset(place);
  const start: CardOffset = {
    bottom: startsAtTop
      ? area.height - frame.height - START_MARGIN
      : START_MARGIN,
    right: area.width - frame.width - START_MARGIN,
  };
  const offset = clampCardOffset(dragged ?? start, frame, area);
  const move = (next: CardOffset) => setSmallPlayerOffset(place, next);
  const drag = useCardDrag({
    card: () => frame,
    container: () => area,
    offset,
    onMove: move,
  });
  const isLaidOut = area.width > 0;
  // The piano and the practice tools can leave the shell's content too short.
  const hasRoom = area.height >= frame.height && area.width >= frame.width;
  const cornerBottom = place === 'corner' && hasRoom ? offset.bottom : null;

  // Toasts and the ends of lists keep clear of it.
  useEffect(() => {
    setFloatingVideoCornerBottom(cornerBottom);

    return () => setFloatingVideoCornerBottom(null);
  }, [cornerBottom]);

  return (
    <View
      onLayout={({ nativeEvent }) => {
        const { height, width } = nativeEvent.layout;

        setArea({ height, width });
      }}
      pointerEvents="box-none"
      style={styles.area}
    >
      {isLaidOut ? null : <PendingClaim priority={frameProps.priority} />}
      {isLaidOut && !hasRoom ? (
        <WaitingClaim priority={frameProps.priority} />
      ) : null}
      {hasRoom ? (
        <SmallPlayerFrame
          {...frameProps}
          gripHandlers={{
            ...drag.handlers,
            onKeyDown: (event: KeyPress) => {
              const by = KEY_MOVES[event.key ?? event.nativeEvent?.key ?? ''];

              if (by) {
                event.preventDefault?.();
                move(dragCardOffset(offset, by, frame, area));
              }
            },
            tabIndex: 0,
          }}
          style={[styles.frame, offset]}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  area: { flex: 1 },
  frame: { position: 'absolute' },
});
