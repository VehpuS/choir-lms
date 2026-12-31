import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DriveSessionMenu } from '../../auth/google-drive/components/drive-session-menu';
import type { DriveSessionMenuController } from '../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import { DestinationHeader } from '../../components/destination-header';
import { OutlinedActionButton } from '../../components/outlined-action-button';
import type { useRehearsalLibraryController } from '../../library/saved-rehearsal-library/use-rehearsal-library-controller';
import {
  useRecentDestinations,
  type EmbeddedFolderPickerSelection,
} from '../../library/components/folder-browser';
import { resolveFolderPickerCommit } from '../../library/components/folder-browser/model/destination-rules';
import { appTheme } from '../../utils/theme';
import { groupDriveBasket } from '../../library/drive/utils/drive-basket-model';
import { resolveDriveImportReviewHeaderMode } from './drive-import-progress-model';
import { getDriveImportReviewHeaderCopy } from './screen-copy';
import { ImportRunSection } from './import-run-section';
import { DRIVE_IMPORT_RECENT_PURPOSE, ReviewBody } from './review-body';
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
  // The folder shown in the browser, which is where the import goes.
  const [destination, setDestination] =
    useState<EmbeddedFolderPickerSelection | null>(null);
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

  const location = destination?.path.at(-1);
  // It waits, in view, while the folder's plan or a new folder is being made.
  const commit = location
    ? resolveFolderPickerCommit({
        isBusy:
          driveImportState.status !== 'review' || destination?.isBusy === true,
        location,
        verb: 'Import',
      })
    : null;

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
      {headerMode === 'default' ? (
        <ReviewBody
          basketGroups={basketGroups}
          driveImportState={driveImportState}
          files={controller.savedLibrary.files}
          hasFolderSelection={reviewState.hasFolderSelection}
          mode={reviewState.mode}
          onRemove={controller.search.selection.remove}
          onSelectionChange={(selection) => {
            setDestination(selection);
            reviewState.selectDestinationFolder(
              selection.path.at(-1)?.id ?? null,
            );
          }}
          onSelectMode={reviewState.selectMode}
          stagedFolderId={stagedFolderId}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, scrollGutterStyles.content]}
          showsVerticalScrollIndicator={false}
          style={scrollGutterStyles.scrollView}
        >
          <ImportRunSection
            driveImportState={driveImportState}
            onOpenFolder={onOpenLibraryFolder}
            onRetryFailed={() => controller.driveImport.retry()}
            quickMove={quickMove}
          />
        </ScrollView>
      )}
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
            {commit ? (
              <OutlinedActionButton
                accessibilityLabel={commit.accessibilityLabel}
                disabled={commit.isDisabled}
                fill
                label={commit.label}
                onPress={() => {
                  void recentDestinations.remember(destination?.path ?? []);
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
