import { ScrollView, StyleSheet, View } from 'react-native';

import {
  resolveBottomSheetSizeStyle,
  type BottomSheetSize,
} from './bottom-sheet-surface-model';
import { ModalSurfaceBase } from './modal-surface-base';
import { SectionHeading } from './section-heading';

import { useVideoRoomAboveSheet } from '../../components/floating-video/use-video-surface';
import { darkScrollbarStyle } from '../../components/dark-scrollbar';
import { useLayoutClass } from '../../routing/shell/layout-class';
import { appTheme } from '../../utils/theme';

type BottomSheetSurfaceProps = {
  children: React.ReactNode;
  eyebrow?: string;
  /**
   * Actions that stay at the bottom while the content scrolls (Cancel, Save,
   * Done). Anything inside the content scrolls away with it.
   */
  footer?: React.ReactNode;
  isVisible: boolean;
  onClose: () => void;
  /**
   * Scrolls the content under the title when it is taller than the screen. For
   * a sheet whose content has no scroll area of its own; one that has its own
   * (a list, a text field) leaves this off so scrolling is not nested.
   */
  scrollable?: boolean;
  /**
   * `tall` keeps one fixed height: the content fills the space between the
   * title and the footer, so the footer stays put (a folder picker).
   */
  size?: BottomSheetSize;
  title?: string;
  /** Lines before the title ellipsizes; 0 shows it in full. */
  titleNumberOfLines?: number;
};

const BACKDROP = appTheme.colors.scrim;
const CARD_BACKGROUND = appTheme.colors.bg;

export const BottomSheetSurface = ({
  children,
  eyebrow,
  footer,
  isVisible,
  onClose,
  scrollable = false,
  size = 'content',
  title,
  titleNumberOfLines = 1,
}: BottomSheetSurfaceProps) => {
  // A wide, short window has no height for a bottom sheet's list, so the same
  // sheet is a full-height panel against the trailing edge there.
  const isSideSheet = useLayoutClass() === 'wide-short';
  const hasVideoAbove = useVideoRoomAboveSheet() > 0;

  if (!isVisible) {
    return null;
  }

  return (
    <ModalSurfaceBase
      backdropColor={BACKDROP}
      isVisible={isVisible}
      onRequestClose={onClose}
      placement="bottom"
      presentation={isSideSheet ? 'side-sheet' : 'default'}
      surfaceStyle={[
        styles.sheet,
        isSideSheet ? styles.sideSheet : null,
        resolveBottomSheetSizeStyle(size, isSideSheet, hasVideoAbove),
      ]}
    >
      {isSideSheet ? null : <View style={styles.grabber} />}
      {eyebrow || title ? (
        <SectionHeading
          eyebrow={eyebrow}
          style={styles.copyGroup}
          title={title}
          titleNumberOfLines={titleNumberOfLines}
          titleStyle={styles.title}
        />
      ) : null}
      {scrollable ? (
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          style={[darkScrollbarStyle, styles.scroll]}
        >
          {children}
        </ScrollView>
      ) : size === 'tall' ? (
        <View style={styles.tallBody}>{children}</View>
      ) : (
        children
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </ModalSurfaceBase>
  );
};

// Bottom sheet (screens 1f, 1h, 1i): ground-colored, 22pt top radius, a
// centered grabber, and an edge-plus-ambient-darkness elevation.
const GRABBER_WIDTH = 52;
const GRABBER_HEIGHT = 4;
const SHEET_BOTTOM_PADDING = 34;

const styles = StyleSheet.create({
  copyGroup: {
    gap: appTheme.space.xxs,
  },
  footer: {
    gap: appTheme.space.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: GRABBER_WIDTH,
    height: GRABBER_HEIGHT,
    marginBottom: appTheme.space.xxs,
    borderRadius: appTheme.radius.pill,
    backgroundColor: appTheme.colors.divider,
  },
  // Shrinks under the surface's height cap instead of pushing past the screen.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: appTheme.space.md,
  },
  sheet: {
    ...appTheme.elevation.sheet,
    borderBottomWidth: 0,
    gap: appTheme.space.md,
    paddingHorizontal: appTheme.space.sheetInset,
    paddingTop: appTheme.space.sm,
    paddingBottom: SHEET_BOTTOM_PADDING,
    borderTopLeftRadius: appTheme.radius.sheet,
    borderTopRightRadius: appTheme.radius.sheet,
    backgroundColor: CARD_BACKGROUND,
  },
  // Against the trailing edge: rounded on the side that faces the content, and
  // no bottom margin for a home indicator (the safe-area frame handles it).
  sideSheet: {
    borderTopLeftRadius: appTheme.radius.sheet,
    borderBottomLeftRadius: appTheme.radius.sheet,
    borderTopRightRadius: 0,
    paddingTop: appTheme.space.md,
    paddingBottom: appTheme.space.md,
  },
  // Takes the height left between the title and the footer.
  tallBody: {
    flex: 1,
    minHeight: 0,
  },
  title: {
    ...appTheme.type.sheetTitle,
    color: appTheme.colors.text,
  },
});
