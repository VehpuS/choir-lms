import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import type { DriveAuthorizationStatusCopy } from '../../utils/authorization';
import { getDriveSessionTriggerCopy } from '../../utils/authorization';

import { useVideoPopover } from '../../../../components/floating-video/use-video-surface';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import { useLayoutClass } from '../../../../routing/shell/layout-class';
import {
  BundleGroupButton,
  DriveSessionMenuBundleGroup,
  type AccountMenuBundleFlowKind,
} from './drive-session-menu-bundle-group';
import { getAccountMenuMaxHeight } from './drive-session-menu-model';

type DriveSessionMenuPanelProps = {
  canClearAuthorization: boolean;
  canStartAuthorization: boolean;
  isBusy: boolean;
  onClearAuthorization: () => void;
  /** Opens a library bundle flow: back up, restore, or import a shared library. */
  onOpenBundleFlow?: (kind: AccountMenuBundleFlowKind) => void;
  /** Absent where nothing is stored offline (native, for now). */
  onOpenOfflineFiles?: () => void;
  onOpenPrivacy: () => void;
  onOpenSettings: () => void;
  onStartAuthorization: () => void;
  statusCopy: DriveAuthorizationStatusCopy;
};

/**
 * What the card shows. `back-from-bundle-group` is the top level again, with
 * focus returned to the button that opened the group.
 */
type MenuLevel = 'top' | 'bundle-group' | 'back-from-bundle-group';

const getStatusBadgeStyle = (tone: DriveAuthorizationStatusCopy['tone']) => {
  if (tone === 'ready') {
    return styles.statusBadgeReady;
  }

  if (tone === 'warning') {
    return styles.statusBadgeWarning;
  }

  if (tone === 'error') {
    return styles.statusBadgeError;
  }

  return styles.statusBadgeNeutral;
};

const getStatusBadgeLabelStyle = (
  tone: DriveAuthorizationStatusCopy['tone'],
) => {
  if (tone === 'ready') {
    return styles.statusBadgeLabelReady;
  }

  if (tone === 'warning') {
    return styles.statusBadgeLabelWarning;
  }

  if (tone === 'error') {
    return styles.statusBadgeLabelError;
  }

  return styles.statusBadgeLabelNeutral;
};

export const DriveSessionMenuPanel = ({
  canClearAuthorization,
  canStartAuthorization,
  isBusy,
  onClearAuthorization,
  onOpenBundleFlow,
  onOpenOfflineFiles,
  onOpenPrivacy,
  onOpenSettings,
  onStartAuthorization,
  statusCopy,
}: DriveSessionMenuPanelProps) => {
  const panelRef = useVideoPopover();
  const triggerCopy = getDriveSessionTriggerCopy(statusCopy);
  const maxHeight = getAccountMenuMaxHeight(
    useLayoutClass(),
    useWindowDimensions().height,
  );

  // The menu unmounts when it closes, so it always opens at its top level.
  const [level, setLevel] = useState<MenuLevel>('top');

  if (level === 'bundle-group' && onOpenBundleFlow) {
    return (
      <View ref={panelRef} style={styles.panel}>
        <ScrollView
          contentContainerStyle={styles.panelContent}
          style={{ maxHeight }}
        >
          <DriveSessionMenuBundleGroup
            onBack={() => {
              setLevel('back-from-bundle-group');
            }}
            onOpenBundleFlow={onOpenBundleFlow}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View ref={panelRef} style={styles.panel}>
      <ScrollView
        contentContainerStyle={styles.panelContent}
        style={{ maxHeight }}
      >
        <View style={styles.panelHeader}>
          <View style={styles.panelHeaderCopy}>
            <Text style={styles.panelTitle}>{triggerCopy.title}</Text>
          </View>
          <View
            style={[styles.statusBadge, getStatusBadgeStyle(statusCopy.tone)]}
          >
            <Text
              style={[
                styles.statusBadgeLabel,
                getStatusBadgeLabelStyle(statusCopy.tone),
              ]}
            >
              {triggerCopy.status}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <OutlinedActionButton
            disabled={!canStartAuthorization}
            isBusy={isBusy}
            label={statusCopy.actionLabel}
            onPress={onStartAuthorization}
            variant="accent"
          />

          {canClearAuthorization ? (
            <OutlinedActionButton
              label="Forget session"
              onPress={onClearAuthorization}
              variant="neutral"
            />
          ) : null}
          {onOpenBundleFlow ? (
            <BundleGroupButton
              hasReturnedFocus={level === 'back-from-bundle-group'}
              onPress={() => {
                setLevel('bundle-group');
              }}
            />
          ) : null}
          {onOpenOfflineFiles ? (
            <OutlinedActionButton
              label="Offline files"
              onPress={onOpenOfflineFiles}
              variant="neutral"
            />
          ) : null}
          <OutlinedActionButton
            label="Settings"
            onPress={onOpenSettings}
            variant="neutral"
          />
          <OutlinedActionButton
            accessibilityHint="Opens in a new tab"
            label="Privacy"
            onPress={onOpenPrivacy}
            variant="neutral"
          />
        </View>
      </ScrollView>
    </View>
  );
};

// An account card anchored under the header's account button: radius 8, the
// raised edge-plus-darkness elevation, and outlined actions (design Decision 8).
const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: appTheme.space.touchTarget + appTheme.space.xs,
    right: 0,
    width: 286,
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.surface,
    ...appTheme.elevation.raised,
  },
  panelContent: {
    gap: appTheme.space.lg,
    padding: 16,
  },
  panelHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  panelHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  panelTitle: {
    color: appTheme.colors.text,
    fontSize: 17,
    fontWeight: appTheme.fontWeight.medium,
    lineHeight: 22,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: appTheme.radius.pill,
  },
  statusBadgeNeutral: {
    backgroundColor: appTheme.colors.bg,
  },
  statusBadgeReady: {
    backgroundColor: appTheme.colors.successFill,
  },
  statusBadgeWarning: {
    backgroundColor: appTheme.colors.warningFill,
  },
  statusBadgeError: {
    backgroundColor: appTheme.colors.dangerFill,
  },
  statusBadgeLabel: {
    ...appTheme.type.kicker,
    fontWeight: appTheme.fontWeight.medium,
  },
  statusBadgeLabelNeutral: {
    color: appTheme.colors.text,
  },
  statusBadgeLabelReady: {
    color: appTheme.colors.success,
  },
  statusBadgeLabelWarning: {
    color: appTheme.colors.warning,
  },
  statusBadgeLabelError: {
    color: appTheme.colors.danger,
  },
  actions: {
    gap: appTheme.space.sm,
  },
});
