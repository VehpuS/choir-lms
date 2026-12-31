import { useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { scrollGutterStyles } from '../../components/scroll-gutter';
import {
  StickyHeaderHost,
  StickyHeaderProvider,
  useStickyHeaderTracking,
} from '../../components/sticky-header';
import { appTheme } from '../../utils/theme';

type AddScrollViewProps = {
  children: ReactNode;
};

/**
 * Add's scrolling area. The folder row and selection bar pin over its top
 * edge once the list scrolls past them, as in the Library's views. It is its
 * own component so the tracking starts afresh, at the top, whenever the
 * import review replaces the list and gives it back.
 */
export const AddScrollView = ({ children }: AddScrollViewProps) => {
  const scrollViewRef = useRef<ScrollView | null>(null);
  const stickyHeader = useStickyHeaderTracking(scrollViewRef);

  return (
    <StickyHeaderProvider value={stickyHeader.store}>
      <StickyHeaderHost />
      <ScrollView
        contentContainerStyle={[styles.content, scrollGutterStyles.content]}
        onContentSizeChange={stickyHeader.handleContentSizeChange}
        onLayout={stickyHeader.handleLayout}
        onScroll={stickyHeader.handleScroll}
        ref={scrollViewRef}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        style={[styles.scrollView, scrollGutterStyles.scrollView]}
      >
        {children}
      </ScrollView>
    </StickyHeaderProvider>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingTop: 12,
    paddingBottom: 20,
  },
  scrollView: {
    flex: 1,
    backgroundColor: appTheme.colors.pageBackground,
  },
});
