import {
  createContext,
  useCallback,
  useContext,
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
import { scrollGutterStyles } from '../scroll-gutter';
import {
  resolveCurrentScrollOffsetY,
  resolveStickyHeaderPinned,
  resolveStickyHeaderSlotContentTop,
} from './sticky-header-model';
import {
  createStickyHeaderStore,
  type StickyHeaderMeasure,
  type StickyHeaderSnapshot,
  type StickyHeaderStore,
} from './sticky-header-store';

type MeasurableScrollView = ScrollView & {
  measureInWindow: StickyHeaderMeasure;
};

const StickyHeaderContext = createContext<StickyHeaderStore | null>(null);

/**
 * Wraps a screen's fixed header and its ScrollView with the store that
 * `useStickyHeaderTracking` returned, so the slots inside pin on that screen.
 */
export const StickyHeaderProvider = StickyHeaderContext.Provider;

const subscribeToNothing = () => () => undefined;

const useStickyHeaderState = <TState,>(
  store: StickyHeaderStore | null,
  select: (snapshot: StickyHeaderSnapshot | null) => TState,
): TState =>
  useSyncExternalStore(store?.subscribe ?? subscribeToNothing, () =>
    select(store?.getSnapshot() ?? null),
  );

type StickyHeaderSlotProps = {
  /** The header in its place in the list. */
  children: ReactNode;
  /**
   * What pins under the screen's top once the list scrolls past the slot,
   * when it is not `children` themselves. It can be a compact form of them;
   * only one of the two is mounted.
   */
  pinned?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Marks a header deep in a scrolling screen that pins under the screen's top
 * (`StickyHeaderHost`) once the list scrolls past it. While pinned, the slot
 * keeps its height as an empty placeholder so the list does not jump, and the
 * header is moved, not copied, so its controls stay unique on screen. A screen
 * holds one slot at a time; without a `StickyHeaderProvider` above it, the
 * header simply stays in the list.
 */
export const StickyHeaderSlot = ({
  children,
  pinned,
  style,
}: StickyHeaderSlotProps) => {
  const slotRef = useRef<View | null>(null);
  const store = useContext(StickyHeaderContext);
  const isPinned = useStickyHeaderState(
    store,
    (snapshot) => snapshot?.isPinned ?? false,
  );
  const [inlineHeight, setInlineHeight] = useState(0);

  useEffect(() => {
    store?.setContent(pinned ?? <View style={style}>{children}</View>);
  }, [children, pinned, store, style]);

  useEffect(() => {
    if (!store) {
      return;
    }

    store.setMeasure((callback) => {
      slotRef.current?.measureInWindow(callback);
    });

    // Withdraw on unmount so leaving the view never strands a pinned header.
    return () => {
      store.setMeasure(null);
      store.setContent(null);
      store.setPinned(false);
    };
  }, [store]);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!isPinned) {
        setInlineHeight(event.nativeEvent.layout.height);
      }

      store?.notifyLayout();
    },
    [isPinned, store],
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
  const store = useContext(StickyHeaderContext);
  const content = useStickyHeaderState(store, (snapshot) =>
    snapshot?.isPinned ? snapshot.content : null,
  );

  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      {content !== null ? (
        // As wide as the ScrollView it covers, gutter included, so a row's
        // accent mark does not show beside it.
        <View
          style={[
            styles.host,
            scrollGutterStyles.content,
            scrollGutterStyles.scrollView,
          ]}
        >
          {content}
        </View>
      ) : null}
    </View>
  );
};

/**
 * Feeds the sticky header the screen ScrollView's scroll offset and layout,
 * and pins or unpins it as the slot's place passes the viewport's top. Pass
 * the returned `store` to `StickyHeaderProvider`.
 */
export const useStickyHeaderTracking = (
  scrollViewRef: RefObject<ScrollView | null>,
) => {
  const [store] = useState(createStickyHeaderStore);
  const scrollOffsetYRef = useRef(0);
  const slotContentTopRef = useRef<number | null>(null);

  const updatePinned = useCallback(() => {
    store.setPinned(
      resolveStickyHeaderPinned({
        scrollOffsetY: scrollOffsetYRef.current,
        slotContentTop: slotContentTopRef.current,
      }),
    );
  }, [store]);

  const refreshSlotTop = useCallback(() => {
    const measureSlot = store.getMeasure();
    const scrollView = scrollViewRef.current as MeasurableScrollView | null;

    if (!measureSlot || !scrollView) {
      slotContentTopRef.current = null;
      updatePinned();
      return;
    }

    scrollView.measureInWindow((_viewportX, viewportWindowY) => {
      measureSlot((_slotX, slotWindowY) => {
        scrollOffsetYRef.current = resolveCurrentScrollOffsetY({
          lastEventOffsetY: scrollOffsetYRef.current,
          scrollableNode: scrollView.getScrollableNode(),
        });
        slotContentTopRef.current = resolveStickyHeaderSlotContentTop({
          scrollOffsetY: scrollOffsetYRef.current,
          slotWindowY,
          viewportWindowY,
        });
        updatePinned();
      });
    });
  }, [scrollViewRef, store, updatePinned]);

  useEffect(
    () => store.subscribeLayout(refreshSlotTop),
    [refreshSlotTop, store],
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
      store,
    }),
    [refreshSlotTop, store, updatePinned],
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
