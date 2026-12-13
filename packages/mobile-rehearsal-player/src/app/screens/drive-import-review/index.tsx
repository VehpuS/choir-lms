import { indexRehearsalLibraryFolders } from '@org/audio-library-models';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DriveSessionMenu } from '../../auth/google-drive/components/drive-session-menu';
import type { DriveSessionMenuController } from '../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import { DestinationHeader } from '../../components/destination-header';
import { OutlinedActionButton } from '../../components/outlined-action-button';
import type { useRehearsalLibraryController } from '../../library/saved-rehearsal-library/use-rehearsal-library-controller';
import { useRecentDestinations } from '../../library/components/folder-browser';
import type { FolderBrowserLocation } from '../../library/components/folder-browser/model/navigation';
import { appTheme } from '../../utils/theme';
import { BasketSection } from './basket-section';
import { groupDriveBasket } from '../../library/drive/utils/drive-basket-model';
import {
  DestinationPickerSection,
  DRIVE_IMPORT_RECENT_PURPOSE,
} from './destination-picker-section';
import { resolveDriveImportReviewHeaderMode } from './drive-import-progress-model';
import { getDriveImportReviewHeaderCopy } from './screen-copy';
import { ModePickerSection } from './mode-picker-section';
import { SummaryCountsSection } from './summary-counts-section';
import { useDriveImportReviewState } from './use-drive-import-review-state';
import { useImportQuickMove } from './use-import-quick-move';
import { scrollGutterStyles } from '../../components/scroll-gutter';

type DriveImportReviewScreenProps = {
  authorization: DriveSessionMenuController;
  controller: ReturnType<typeof useRehearsalLibraryController>;
  /** Shows a library folder in Files (`Open <folder>` after a move). */
  onOpenLibraryFolder: (folderId: string) => void;
};

export const DriveImportReviewScreen = ({
  authorization,
  controller,
  onOpenLibraryFolder,
}: DriveImportReviewScreenProps) => {
  const [isSessionMenuVisible, setIsSessionMenuVisible] = useState(false);
  const headerCopy = getDriveImportReviewHeaderCopy();
  const { tree } = controller.savedLibrary.files;
  const foldersById = useMemo(
    () => indexRehearsalLibraryFolders(tree?.folders ?? []),
    [tree],
  );
  const [destinationPath, setDestinationPath] = useState<
    readonly FolderBrowserLocation[]
  >([]);
  const recentDestinations = useRecentDestinations({
    purpose: DRIVE_IMPORT_RECENT_PURPOSE,
  });
  // The folder Files staged, read once: the review opens there, and the
  // staging is cleared when the review ends so it cannot leak into a later save.
  const [stagedFolderId] = useState(
    () => controller.savedLibrary.files.pendingDriveImportFolderId,
  );
  const reviewState = useDriveImportReviewState({
    driveImport: controller.driveImport,
    initialDestinationFolderId: stagedFolderId,
    rootFolderId: controller.savedLibrary.files.rootFolderId,
    selectedResults: controller.search.selection.selectedResults,
  });
  const basketGroups = useMemo(
    () => groupDriveBasket(controller.search.selection.selectedResults),
    [controller.search.selection.selectedResults],
  );
  const driveImportState = controller.driveImport.state;
  const quickMove = useImportQuickMove({
    driveImportState,
    files: controller.savedLibrary.files,
  });
  const headerMode = resolveDriveImportReviewHeaderMode(
    driveImportState.status,
  );

  const exitReview = (action: () => void) => {
    setIsSessionMenuVisible(false);
    controller.driveImport.reset();
    controller.savedLibrary.files.clearPendingDriveImportFolderId();
    action();
  };

  return (
    <View style={styles.screen}>
      {isSessionMenuVisible ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setIsSessionMenuVisible(false)}
          style={styles.menuBackdrop}
        />
      ) : null}
      <DestinationHeader
        style={styles.destinationHeader}
        subtitle={headerCopy.helper}
        title={headerCopy.title}
        trailingAction={
          <DriveSessionMenu
            canClearAuthorization={authorization.canClearAuthorization}
            canStartAuthorization={authorization.canStartAuthorization}
            isBusy={authorization.isBusy}
            isVisible={isSessionMenuVisible}
            onClearAuthorization={() => {
              setIsSessionMenuVisible(false);
              void authorization.clearAuthorization();
            }}
            onStartAuthorization={() => {
              setIsSessionMenuVisible(false);
              void authorization.startAuthorization();
            }}
            onToggleVisibility={() => {
              setIsSessionMenuVisible((currentValue) => !currentValue);
            }}
            statusCopy={authorization.statusCopy}
          />
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, scrollGutterStyles.content]}
        showsVerticalScrollIndicator={false}
        style={scrollGutterStyles.scrollView}
      >
        {headerMode === 'default' ? (
          <>
            <BasketSection
              groups={basketGroups}
              onRemove={controller.search.selection.remove}
            />
            <DestinationPickerSection
              folderExists={(folderId) => foldersById.has(folderId)}
              onSelectionChange={({ path }) => {
                setDestinationPath(path);
                reviewState.selectDestinationFolder(path.at(-1)?.id ?? null);
              }}
              stagedFolderId={stagedFolderId}
              tree={tree}
            />
            {reviewState.hasFolderSelection ? (
              <ModePickerSection
                mode={reviewState.mode}
                onSelectMode={reviewState.selectMode}
              />
            ) : null}
          </>
        ) : null}
        <SummaryCountsSection
          driveImportState={driveImportState}
          onOpenFolder={onOpenLibraryFolder}
          onRetryFailed={() => controller.driveImport.retry()}
          quickMove={quickMove}
        />
      </ScrollView>
      <View style={styles.footer}>
        {headerMode === 'default' ? (
          <>
            <OutlinedActionButton
              label="Back"
              onPress={() => exitReview(controller.search.selection.edit)}
            />
            <OutlinedActionButton
              label="Cancel"
              onPress={() => exitReview(controller.search.selection.cancel)}
            />
            {driveImportState.status === 'review' ? (
              <OutlinedActionButton
                fill
                label="Confirm import"
                onPress={() => {
                  void recentDestinations.remember(destinationPath);
                  controller.savedLibrary.files.clearPendingDriveImportFolderId();
                  void controller.driveImport.execute();
                }}
                variant="accent"
              />
            ) : null}
          </>
        ) : null}
        {headerMode === 'executing' ? (
          <OutlinedActionButton
            fill
            label="Cancel import"
            onPress={() => controller.driveImport.cancel()}
            variant="accent"
          />
        ) : null}
        {headerMode === 'completed' ? (
          <OutlinedActionButton
            fill
            label="Dismiss"
            onPress={() => exitReview(controller.search.selection.cancel)}
            variant="accent"
          />
        ) : null}
      </View>
      {quickMove.nodes}
    </View>
  );
};

// Review sits on the ground like Add (screen 1e), with sections separated by
// space and kickers, and 1h's pinned outlined-action footer.
const styles = StyleSheet.create({
  content: {
    gap: appTheme.space.xl,
    paddingTop: appTheme.space.xl,
    paddingBottom: appTheme.space.xl,
  },
  destinationHeader: {
    marginTop: appTheme.space.md,
  },
  footer: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
    paddingTop: appTheme.space.sm,
    paddingBottom: appTheme.space.xxs,
    borderTopWidth: 1,
    borderTopColor: appTheme.colors.hairline,
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  screen: {
    flex: 1,
    backgroundColor: appTheme.colors.bg,
  },
});
