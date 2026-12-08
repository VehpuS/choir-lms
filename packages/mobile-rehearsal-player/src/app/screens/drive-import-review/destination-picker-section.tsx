import type { RehearsalLibraryFileTree } from '@org/audio-library-models';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  EmbeddedFolderPicker,
  type EmbeddedFolderPickerSelection,
} from '../../library/components/folder-browser';
import { createLibraryFolderSource } from '../../library/components/folder-browser/sources/library-folder-source';
import { SectionHeading } from '../../library/components/section-heading';
import { appTheme } from '../../utils/theme';
import { getDriveImportReviewDestinationCopy } from './screen-copy';

const { colors, space } = appTheme;

/** Recent import destinations, kept apart from moves (design Decision 6). */
export const DRIVE_IMPORT_RECENT_PURPOSE = 'library-import';

// About five folder rows: enough to browse while the import summary below
// stays close to the fold. Fixed, so navigating never moves the summary.
const DESTINATION_LIST_HEIGHT = 240;

type DestinationPickerSectionProps = {
  /** Remembered destinations that no longer exist are dropped. */
  folderExists: (folderId: string) => boolean;
  onSelectionChange: (selection: EmbeddedFolderPickerSelection) => void;
  tree: RehearsalLibraryFileTree | null;
};

/**
 * The import's library destination, browsed in place (task 4.3): the folder
 * shown is the destination, and the screen's pinned `Confirm import` commits
 * it. It opens at the last import destination, else the library root.
 */
export const DestinationPickerSection = ({
  folderExists,
  onSelectionChange,
  tree,
}: DestinationPickerSectionProps) => {
  const copy = getDriveImportReviewDestinationCopy();
  const source = useMemo(
    () => (tree ? createLibraryFolderSource({ tree }) : null),
    [tree],
  );

  return (
    <View style={styles.section}>
      <SectionHeading eyebrow={copy.title} />
      {source ? (
        <EmbeddedFolderPicker
          folderExists={folderExists}
          listHeight={DESTINATION_LIST_HEIGHT}
          onSelectionChange={onSelectionChange}
          recentPurpose={DRIVE_IMPORT_RECENT_PURPOSE}
          rootEyebrow="Library"
          searchEverywhereLabel="the whole library"
          source={source}
        />
      ) : (
        <Text style={styles.helper}>{copy.emptyHelper}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  helper: {
    ...appTheme.type.body,
    color: colors.textMuted,
  },
  section: {
    gap: space.xs,
  },
});
