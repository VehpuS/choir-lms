import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { appTheme } from '../../../utils/theme';
import { ChipRow } from './chip-row';
import { ChipDivider } from './part-chips';
import { SafeAreaScreen } from '../../../components/safe-area-frame';
import { MotionModal } from '../../../components/motion-modal';

// Two 44-point buttons side by side, the gap and the screen inset.
const RAIL_OVERLAY_OFFSET = 124;

/** What annotating puts around the score in place of the viewer's controls. */
export type ViewerAnnotation = {
  /** Undo, redo, the marks menu and `Done`, beside the title. */
  header: ReactNode;
  /** The same and the tools, in the compact layout's rail. */
  rail: ReactNode;
  /** Color and size of the tool: under the score, or over it when compact. */
  styleBar: ReactNode;
  tools: ReactNode;
};

type ViewerLayoutProps = {
  /** Opens the annotating mode; sits beside close. */
  annotateButton: ReactNode;
  /** Set while annotating. */
  annotation: ViewerAnnotation | undefined;
  /** The score, with anything laid over it. */
  body: ReactNode;
  closeButton: ReactNode;
  /** A phone held sideways: the controls move to a slim rail beside the score. */
  isCompact: boolean;
  /** Why the shown parts are not what was asked for, when they are not. */
  notices: ReactNode;
  onClose: () => void;
  /**
   * Drawn over the compact layout, outside the rail's scroll view (which
   * would clip it); given where to sit, beside the rail.
   */
  overlay?: (placement: ViewStyle) => ReactNode;
  ownerName: string;
  partChips: ReactNode;
  /** The docked piano; sits under the score, which shrinks to make room. */
  piano: ReactNode;
  sourceChips: ReactNode;
  sourceLabel: string | undefined;
  toolbar: (orientation: 'column' | 'row') => ReactNode;
};

/**
 * Where the viewer's pieces sit. A phone held sideways is too short for a
 * header, two chip rows, and a toolbar above the score, so below a height limit
 * the controls move into a rail beside the score and the chips share one row.
 */
export const ViewerLayout = ({
  annotateButton,
  annotation,
  body,
  closeButton,
  isCompact,
  notices,
  onClose,
  overlay,
  ownerName,
  partChips,
  piano,
  sourceChips,
  sourceLabel,
  toolbar,
}: ViewerLayoutProps) => {
  if (isCompact) {
    return (
      <MotionModal animationType="slide" onRequestClose={onClose} visible>
        <SafeAreaScreen>
          <View style={[styles.screen, styles.screenCompact]}>
            <View style={styles.compactMain}>
              {annotation ? (
                annotation.styleBar
              ) : sourceChips || partChips ? (
                <ChipRow accessibilityLabel="Sources and parts">
                  {sourceChips}
                  {sourceChips && partChips ? <ChipDivider /> : null}
                  {partChips}
                </ChipRow>
              ) : sourceLabel ? (
                <Text numberOfLines={1} style={styles.subtitle}>
                  {`${ownerName} · ${sourceLabel}`}
                </Text>
              ) : null}
              {notices}
              <View style={styles.body}>{body}</View>
              {annotation ? null : piano}
            </View>
            {/* A short phone cannot fit every control, so the rail scrolls. */}
            <ScrollView
              contentContainerStyle={styles.railContent}
              showsVerticalScrollIndicator={false}
              style={styles.rail}
            >
              {annotation ? (
                annotation.rail
              ) : (
                <>
                  <View style={styles.railPair}>
                    {annotateButton}
                    {closeButton}
                  </View>
                  {toolbar('column')}
                </>
              )}
            </ScrollView>
            {annotation ? null : overlay?.(styles.railOverlay)}
          </View>
        </SafeAreaScreen>
      </MotionModal>
    );
  }

  return (
    <MotionModal animationType="slide" onRequestClose={onClose} visible>
      <SafeAreaScreen>
        <View style={styles.screen}>
          <View style={styles.header}>
            <View style={styles.titles}>
              <Text numberOfLines={1} style={styles.title}>
                {annotation ? 'Annotate' : ownerName}
              </Text>
              {annotation || sourceLabel ? (
                <Text numberOfLines={1} style={styles.subtitle}>
                  {annotation ? ownerName : sourceLabel}
                </Text>
              ) : null}
            </View>
            {annotation ? (
              annotation.header
            ) : (
              <View style={styles.headerActions}>
                {annotateButton}
                {closeButton}
              </View>
            )}
          </View>
          {sourceChips && !annotation ? (
            <ChipRow accessibilityLabel="Sheet music sources">
              {sourceChips}
            </ChipRow>
          ) : null}
          {partChips ? (
            <ChipRow accessibilityLabel="Parts">{partChips}</ChipRow>
          ) : null}
          {notices}
          <View style={styles.body}>{body}</View>
          {annotation ? annotation.styleBar : piano}
          {annotation ? annotation.tools : toolbar('row')}
        </View>
      </SafeAreaScreen>
    </MotionModal>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  compactMain: {
    flex: 1,
    gap: appTheme.space.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: appTheme.space.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  rail: {
    flexGrow: 0,
  },
  railPair: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  // Clears the rail and the screen inset, so an overlay sits beside the rail.
  railOverlay: {
    right: RAIL_OVERLAY_OFFSET,
    bottom: appTheme.space.lg,
  },
  // Fills the rail while the controls fit, so close stays at the top and the
  // toolbar at the bottom; taller content scrolls.
  railContent: {
    alignItems: 'center',
    flexGrow: 1,
    gap: appTheme.space.md,
    justifyContent: 'space-between',
  },
  screen: {
    flex: 1,
    gap: appTheme.space.md,
    paddingHorizontal: appTheme.space.screenInset,
    paddingVertical: appTheme.space.lg,
    backgroundColor: appTheme.colors.bg,
  },
  screenCompact: {
    flexDirection: 'row',
    paddingVertical: appTheme.space.sm,
  },
  subtitle: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
  },
  title: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
  titles: {
    flex: 1,
  },
});
