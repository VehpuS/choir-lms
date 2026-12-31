import { indexRehearsalLibraryFolders } from '@org/audio-library-models';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useEscapeToDismiss } from '../../components/escape-to-dismiss/use-escape-to-dismiss';
import {
  EmbeddedFolderPicker,
  type EmbeddedFolderPickerProps,
} from '../../library/components/folder-browser/picker/embedded-folder-picker';
import { useLayoutClass } from '../../routing/shell/layout-class';
import { appTheme } from '../../utils/theme';
import { useLibraryPickerSource } from '../add/use-library-picker-source';
import { getDriveImportSummaryBarCopy } from './drive-import-review-model';
import { ReviewDetails, type ReviewDetailsProps } from './review-details';
import { resolveDriveImportReviewLayout } from './review-layout-model';
import { getDriveImportReviewDestinationCopy } from './screen-copy';
import { resolveStagedDestinationPath } from './staged-destination-path';
import { SummaryBar } from './summary-bar';

const { colors, space } = appTheme;

/** Recent import destinations, kept apart from moves (design Decision 6). */
export const DRIVE_IMPORT_RECENT_PURPOSE = 'library-import';

type ReviewBodyProps = ReviewDetailsProps &
  Pick<
    EmbeddedFolderPickerProps<never>,
    'onSelectionChange' | 'recentStorage' | 'searchHistoryStorage'
  > & {
    files: Parameters<typeof useLibraryPickerSource>[0];
    /** The folder Files staged (`Add tracks from Drive`), opened first. */
    stagedFolderId?: string | null;
  };

/**
 * The review before an import starts. The library's folder browser fills the
 * screen: the folder shown is the destination, and it opens at the folder
 * Files staged, else the last import destination, else the library root. The
 * summary and what it is made of sit behind a fixed bar, or beside the
 * folders where the window is wide enough.
 */
export const ReviewBody = ({
  files,
  onSelectionChange,
  recentStorage,
  searchHistoryStorage,
  stagedFolderId = null,
  ...details
}: ReviewBodyProps) => {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const layoutClass = useLayoutClass();
  const { width: windowWidth } = useWindowDimensions();
  const { tree } = files;
  const { folderExists, source } = useLibraryPickerSource(files);
  const isSideBySide =
    resolveDriveImportReviewLayout({ layoutClass, windowWidth }) ===
    'side-by-side';
  const isCovered = isDetailsOpen && !isSideBySide;
  const closeDetails = () => setIsDetailsOpen(false);
  const initialPath = useMemo(
    () =>
      source
        ? resolveStagedDestinationPath({
            foldersById: indexRehearsalLibraryFolders(tree?.folders ?? []),
            rootId: source.roots[0]?.id,
            stagedFolderId,
          })
        : undefined,
    // Read when the review opens; later tree edits must not move the picker.
    [source !== null, stagedFolderId],
  );

  useEscapeToDismiss(isCovered, closeDetails);

  const detailsNode = <ReviewDetails {...details} />;
  const cover = isCovered ? detailsNode : undefined;
  const summaryBar = isSideBySide ? null : (
    <SummaryBar
      copy={getDriveImportSummaryBarCopy(
        details.driveImportState,
        details.basketGroups.flatMap(({ entries }) => entries).length,
      )}
      isExpanded={isDetailsOpen}
      onToggle={() => setIsDetailsOpen((current) => !current)}
    />
  );

  return (
    <View style={[styles.body, isSideBySide && styles.sideBySide]}>
      <View style={styles.destination}>
        {source ? (
          <EmbeddedFolderPicker
            accessory={summaryBar}
            cover={cover}
            folderExists={folderExists}
            initialPath={initialPath}
            isNamingInline={layoutClass === 'wide-short'}
            onNewFolder={closeDetails}
            onSelectionChange={onSelectionChange}
            recentPurpose={DRIVE_IMPORT_RECENT_PURPOSE}
            recentStorage={recentStorage}
            rootEyebrow="Library"
            searchEverywhereLabel="the whole library"
            searchHistoryStorage={searchHistoryStorage}
            source={source}
            verb="Import"
          />
        ) : (
          <>
            <View style={styles.destination}>
              {cover ?? (
                <Text style={styles.helper}>
                  {getDriveImportReviewDestinationCopy().emptyHelper}
                </Text>
              )}
            </View>
            {summaryBar}
          </>
        )}
      </View>
      {isSideBySide ? <View style={styles.side}>{detailsNode}</View> : null}
    </View>
  );
};

const SIDE_MAX_WIDTH = 400;

const styles = StyleSheet.create({
  body: {
    flex: 1,
    minHeight: 0,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  destination: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
  },
  helper: {
    ...appTheme.type.body,
    color: colors.textMuted,
  },
  side: {
    width: '40%',
    maxWidth: SIDE_MAX_WIDTH,
    minHeight: 0,
  },
  sideBySide: {
    flexDirection: 'row',
    gap: space.xl,
  },
});
