import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../../utils/theme';
import { InteractionChip } from '../../interaction-chip';
import type { FolderBrowserLocation } from '../model/navigation';
import {
  getRecentDestinationFolder,
  type RecentDestination,
} from '../model/recent-destinations-store';

type RecentDestinationChipsProps = {
  currentFolderId: string;
  destinations: readonly RecentDestination[];
  onOpen: (path: readonly FolderBrowserLocation[]) => void;
};

/**
 * Folders chosen lately for this purpose. A chip goes to the folder; it never
 * commits, so `<Verb> here` stays the one commit point (design Decision 6).
 */
export const RecentDestinationChips = ({
  currentFolderId,
  destinations,
  onOpen,
}: RecentDestinationChipsProps) => {
  if (destinations.length === 0) {
    return null;
  }

  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Recent</Text>
      <ScrollView
        contentContainerStyle={styles.row}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        {destinations.map((destination) => {
          const folder = getRecentDestinationFolder(destination);
          const isCurrent = folder.id === currentFolderId;

          return (
            <InteractionChip
              accessibilityLabel={`Go to ${folder.name}`}
              accessibilitySelected={isCurrent}
              key={folder.id}
              label={folder.name}
              onPress={() => onOpen(destination.path)}
              variant={isCurrent ? 'selected' : 'action'}
            />
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: appTheme.space.xs,
  },
  stack: {
    gap: appTheme.space.xs,
  },
  title: {
    ...appTheme.type.kicker,
    color: appTheme.colors.textMuted,
  },
});
