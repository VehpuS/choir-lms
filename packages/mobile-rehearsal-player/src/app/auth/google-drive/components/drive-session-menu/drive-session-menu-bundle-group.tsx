import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useEscapeToDismiss } from '../../../../components/escape-to-dismiss/use-escape-to-dismiss';
import { useFocusOnMount } from '../../../../components/focus-on-mount/use-focus-on-mount';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { SurfaceIconButton } from '../../../../components/surface-icon-button';
import { appTheme } from '../../../../utils/theme';

export type AccountMenuBundleFlowKind = 'backup' | 'restore' | 'import';

const BUNDLE_GROUP_LABEL = 'Back up and import';
const BACK_ICON_SIZE = 20;

const BUNDLE_ACTIONS: ReadonlyArray<{
  kind: AccountMenuBundleFlowKind;
  label: string;
}> = [
  { kind: 'backup', label: 'Back up library' },
  { kind: 'restore', label: 'Restore from backup' },
  { kind: 'import', label: 'Import shared library' },
];

type BundleGroupButtonProps = {
  /** Back from the group: focus lands here instead of on the page behind. */
  hasReturnedFocus: boolean;
  onPress: () => void;
};

/** The account menu's one row for backup, restore and import. */
export const BundleGroupButton = ({
  hasReturnedFocus,
  onPress,
}: BundleGroupButtonProps) => {
  const buttonRef = useRef<View>(null);

  useFocusOnMount(buttonRef, hasReturnedFocus);

  return (
    <OutlinedActionButton
      label={BUNDLE_GROUP_LABEL}
      onPress={onPress}
      ref={buttonRef}
      trailingIcon="chevron-right"
      variant="neutral"
    />
  );
};

type DriveSessionMenuBundleGroupProps = {
  onBack: () => void;
  onOpenBundleFlow: (kind: AccountMenuBundleFlowKind) => void;
};

/**
 * The account card's second level. It is a layer of its own, so Escape and the
 * browser's or phone's Back return to the menu before they close it.
 */
export const DriveSessionMenuBundleGroup = ({
  onBack,
  onOpenBundleFlow,
}: DriveSessionMenuBundleGroupProps) => {
  const backRef = useRef<View>(null);

  useEscapeToDismiss(true, onBack);
  useFocusOnMount(backRef);

  return (
    <>
      <View style={styles.header}>
        <SurfaceIconButton
          accessibilityLabel="Back to account menu"
          icon="chevron-left"
          onPress={onBack}
          ref={backRef}
          size={BACK_ICON_SIZE}
          style={styles.backButton}
        />
        <Text style={styles.title}>{BUNDLE_GROUP_LABEL}</Text>
      </View>
      <View style={styles.actions}>
        {BUNDLE_ACTIONS.map(({ kind, label }) => (
          <OutlinedActionButton
            key={kind}
            label={label}
            onPress={() => onOpenBundleFlow(kind)}
            variant="neutral"
          />
        ))}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  actions: {
    gap: appTheme.space.sm,
  },
  // Square, like the back button of the folder header in Files.
  backButton: {
    borderRadius: appTheme.radius.md,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  title: {
    color: appTheme.colors.text,
    flex: 1,
    fontSize: 17,
    fontWeight: appTheme.fontWeight.medium,
    lineHeight: 22,
  },
});
