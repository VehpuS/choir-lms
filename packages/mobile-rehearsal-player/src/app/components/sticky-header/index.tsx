import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollView,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { appTheme } from '../../utils/theme';
import {
  resolveStickyHeaderPinned,
  resolveStickyHeaderSlotContentTop,
} from './sticky-header-model';
import {
  stickyHeaderStore,
  type StickyHeaderMeasure,
} from './sticky-header-store';

type MeasurableScrollView = ScrollView & {
  measureInWindow: StickyHeaderMeasure;
};

const useStickyHeaderSnapshot = () =>
  useSyncExternalStore(
    stickyHeaderStore.subscribe,
    stickyHeaderStore.getSnapshot,
  );

const useIsStickyHeaderPinned = () =>
  useSyncExternalStore(
    stickyHeaderStore.subscribe,
    () => stickyHeaderStore.getSnapshot().isPinned,
  );

type StickyHeaderSlotProps = {
  /** The header in its place in the list. */
  children: ReactNode;
  /**
   * What pins under the screen's top once the list scrolls past the slot.
   * It can be a compact form of `children`; only one of the two is mounted.
   */
  pinned: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Marks a header deep in a scrolling screen that pins under the screen's top
 * (`StickyHeaderHost`) once the list scrolls past it. While pinned, the slot
 * keeps its height as an empty placeholder so the list does not jump, and the
 * header is moved, not copied, so its controls stay unique on screen.
 */
export const StickyHeaderSlot = ({
  children,
  pinned,
  style,
}: StickyHeaderSlotProps) => {
  const slotRef = useRef<View | null>(null);
  const isPinned = useIsStickyHeaderPinned();
  const [inlineHeight, setInlineHeight] = useState(0);

  useEffect(() => {
    stickyHeaderStore.setContent(pinned);
  }, [pinned]);

  useEffect(() => {
    stickyHeaderStore.setMeasure((callback) => {
      slotRef.current?.measureInWindow(callback);
    });

    // Withdraw on unmount so leaving the view never strands a pinned header.
    return () => {
      stickyHeaderStore.setMeasure(null);
      stickyHeaderStore.setContent(null);
      stickyHeaderStore.setPinned(false);
    };
  }, []);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!isPinned) {
        setInlineHeight(event.nativeEvent.layout.height);
      }

      stickyHeaderStore.notifyLayout();
    },
    [isPinned],
  );

  return (
    <View
      onLayout={handleLayout}
      ref={slotRef}
      style={isPinned ? { height: inlineHeight } : style}
    >
      {isPinned ? null : children}
    </View>
  );
};

/**
 * Renders the pinned header over the top of the screen's scrolling area. Put
 * it between the screen's fixed header and its ScrollView: it takes no room
 * and draws over the ScrollView's top edge.
 */
export const StickyHeaderHost = () => {
  const { content, isPinned } = useStickyHeaderSnapshot();

  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      {isPinned && content !== null ? (
        <View style={styles.host}>{content}</View>
      ) : null}
    </View>
  );
};

/**
 * Feeds the sticky header the screen ScrollView's scroll offset and layout,
 * and pins or unpins it as the slot's place passes the viewport's top.
 */
export const useStickyHeaderTracking = (
  scrollViewRef: RefObject<ScrollView | null>,
) => {
  const scrollOffsetYRef = useRef(0);
  const slotContentTopRef = useRef<number | null>(null);

  const updatePinned = useCallback(() => {
    stickyHeaderStore.setPinned(
      resolveStickyHeaderPinned({
        scrollOffsetY: scrollOffsetYRef.current,
        slotContentTop: slotContentTopRef.current,
      }),
    );
  }, []);

  const refreshSlotTop = useCallback(() => {
    const measureSlot = stickyHeaderStore.getMeasure();
    const scrollView = scrollViewRef.current as MeasurableScrollView | null;

    if (!measureSlot || !scrollView) {
      slotContentTopRef.current = null;
      updatePinned();
      return;
    }

    scrollView.measureInWindow((_viewportX, viewportWindowY) => {
      measureSlot((_slotX, slotWindowY) => {
        slotContentTopRef.current = resolveStickyHeaderSlotContentTop({
          scrollOffsetY: scrollOffsetYRef.current,
          slotWindowY,
          viewportWindowY,
        });
        updatePinned();
      });
    });
  }, [scrollViewRef, updatePinned]);

  useEffect(
    () => stickyHeaderStore.subscribeLayout(refreshSlotTop),
    [refreshSlotTop],
  );

  return useMemo(
    () => ({
      /** Content above the slot may have grown or shrunk. */
      handleContentSizeChange: refreshSlotTop,
      handleLayout: refreshSlotTop,
      handleScroll(event: { nativeEvent: { contentOffset: { y: number } } }) {
        scrollOffsetYRef.current = event.nativeEvent.contentOffset.y;
        updatePinned();
      },
    }),
    [refreshSlotTop, updatePinned],
  );
};

const styles = StyleSheet.create({
  anchor: {
    height: 0,
    zIndex: 1,
  },
  host: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    paddingTop: appTheme.space.xs,
    paddingBottom: appTheme.space.sm,
    backgroundColor: appTheme.colors.pageBackground,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: appTheme.colors.border,
  },
});
