import { StyleSheet, View } from 'react-native';

import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import type { FolderBrowserLocation } from '../model/navigation';

type FolderBrowserRootSwitcherProps = {
  /** Hidden while searching everywhere, when no root is the one shown. */
  isActive: boolean;
  onSwitchRoot: (root: FolderBrowserLocation) => void;
  roots: readonly FolderBrowserLocation[];
  selectedRootId: string;
};

/** My Drive / Shared with you. A source with one root (the library) shows none. */
export const FolderBrowserRootSwitcher = ({
  isActive,
  onSwitchRoot,
  roots,
  selectedRootId,
}: FolderBrowserRootSwitcherProps) => {
  if (roots.length < 2) {
    return null;
  }

  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {roots.map((root) => {
        const isSelected = isActive && root.id === selectedRootId;

        return (
          <OutlinedActionButton
            fill
            key={root.id}
            label={root.name}
            onPress={() => onSwitchRoot(root)}
            selected={isSelected}
            variant={isSelected ? 'accent' : 'neutral'}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
});
