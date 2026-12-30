import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FloatingVideoSpacer } from '../../components/floating-video/floating-video-spacer';
import { useIsOfflineFilesOpen } from '../offline-files/offline-files-navigation-store';
import { DriveSessionMenu } from '../../auth/google-drive/components/drive-session-menu';
import type { DriveSessionMenuController } from '../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import { isScreenReaderEnabled } from '../../components/scoped-success-acknowledgment/is-screen-reader-enabled';
import { useScopedSuccessAcknowledgment } from '../../components/scoped-success-acknowledgment/use-scoped-success-acknowledgment';
import { DestinationHeader } from '../../components/destination-header';
import { getDestinationHeaderModel } from '../../components/destination-header-model';
import { resolveHeaderSearchToggleOutcome } from '../../components/header-search-toggle-model';
import { OutlinedActionButton } from '../../components/outlined-action-button';
import { AsyncActionStatusCard } from '../../library/components/async-action-status-card';
import { FeedbackCard } from '../../library/components/feedback-card';
import { DriveDiscoveryPanel } from '../../library/drive/components/drive-discovery-panel';
import { ADD_SCREEN_DRIVE_PANEL_ORDER } from '../../library/drive/utils/drive-discovery-layout';
import type { useRehearsalLibraryController } from '../../library/saved-rehearsal-library/use-rehearsal-library-controller';
import type { SourceLocationActionKind } from '../../library/saved-rehearsal-library/use-saved-source-original-location-actions';
import { appTheme } from '../../utils/theme';
import { DriveImportReviewScreen } from '../drive-import-review';
import {
  ACTION_BUTTON_SIZE,
  DriveDiscoveryActionButton,
} from './drive-discovery-action-button';
import {
  createDriveTrackSavedFeedback,
  isAcknowledgedTrackStillSaved,
  resolveTrackSaveDetection,
} from './drive-track-saved-feedback';
import { scrollGutterStyles } from '../../components/scroll-gutter';
import { AddSavedFeedback } from './add-saved-feedback';

const DISMISS_LABEL = 'Dismiss';

const TRACK_SAVED_AUTO_DISMISS_MS = 5000;
const ACTION_ROW_GAP = 12;
// Add reports its own location issues: a saved track's `Show in Add`, and a
// Drive row's `Open in Google Drive`.
const ADD_LOCATION_ISSUE_KINDS: ReadonlySet<SourceLocationActionKind> = new Set(
  ['open-drive-file', 'show-in-add'],
);

type AddScreenProps = {
  authorization: DriveSessionMenuController;
  isActive: boolean;
  libraryController: ReturnType<typeof useRehearsalLibraryController>;
  /** Shows a library folder in Files (the saved card's `Open`). */
  onOpenLibraryFolder: (folderId: string) => void;
};

export const AddScreen = ({
  authorization,
  isActive,
  libraryController,
  onOpenLibraryFolder,
}: AddScreenProps) => {
  const headerModel = getDestinationHeaderModel('add');
  const isOfflineFilesOpen = useIsOfflineFilesOpen();
  const [isSearchBarVisible, setIsSearchBarVisible] = useState(false);
  const [isSessionMenuVisible, setIsSessionMenuVisible] = useState(false);
  const trackSavedFeedback = useScopedSuccessAcknowledgment<
    ReturnType<typeof createDriveTrackSavedFeedback>
  >({
    autoDismissMs: TRACK_SAVED_AUTO_DISMISS_MS,
    isActive,
    isScreenReaderEnabled,
  });
  const savedSourceIdsRef = useRef<Set<string> | null>(null);
  const savedLibrarySources =
    libraryController.savedLibrary.savedLibrarySources;
  const isSavedLibraryLoading = libraryController.savedLibrary.isLoading;
  const isImportReviewReady = libraryController.search.selection.isReviewReady;
  const acknowledgedTrackId = trackSavedFeedback.acknowledgment?.id;

  useEffect(() => {
    const detection = resolveTrackSaveDetection({
      currentSources: savedLibrarySources,
      isLoading: isSavedLibraryLoading,
      // A bulk import reports on its own completion card, so the single-track
      // `Saved to library` card must not follow it back to Add.
      isSuppressed: isImportReviewReady,
      previouslySavedIds: savedSourceIdsRef.current,
    });

    savedSourceIdsRef.current = detection.nextBaselineIds;

    const newlySavedSource = detection.newlySavedSource;

    if (!newlySavedSource) {
      return;
    }

    trackSavedFeedback.show(
      createDriveTrackSavedFeedback({
        trackId: newlySavedSource.id,
        trackName: newlySavedSource.name,
      }),
    );
    // Only isSavedLibraryLoading/savedLibrarySources should trigger this
    // effect; trackSavedFeedback is a fresh object every render, but the
    // effect that actually runs (when one of those changes) always closes
    // over that render's own `show`, so omitting it doesn't risk staleness.
  }, [isSavedLibraryLoading, savedLibrarySources]);

  // Removing the track the card names clears the card; it would otherwise
  // keep celebrating a save that no longer exists.
  useEffect(() => {
    if (
      acknowledgedTrackId &&
      !isAcknowledgedTrackStillSaved({
        currentSources: savedLibrarySources,
        isLoading: isSavedLibraryLoading,
        trackId: acknowledgedTrackId,
      })
    ) {
      trackSavedFeedback.dismiss();
    }
    // `dismiss` is recreated each render but closes over refs and a setter
    // only, so leaving it out of the dependencies cannot go stale.
  }, [acknowledgedTrackId, isSavedLibraryLoading, savedLibrarySources]);

  const handleToggleSearchBar = () => {
    const toggleOutcome = resolveHeaderSearchToggleOutcome({
      isSearchBarVisible,
      searchQuery: libraryController.search.searchQuery,
    });

    setIsSessionMenuVisible(false);

    if (toggleOutcome.shouldDeactivateSearch) {
      libraryController.search.deactivateSearch();
    }

    setIsSearchBarVisible(toggleOutcome.nextIsSearchBarVisible);

    if (toggleOutcome.shouldSubmitSearch) {
      libraryController.search.submitSearch();
    }
  };

  const renderedPanels = ADD_SCREEN_DRIVE_PANEL_ORDER.map((panelKey) => {
    return (
      <DriveDiscoveryPanel
        // A selection ends when the offline files view opens over it (task 1.13).
        isDestinationActive={isActive && !isOfflineFilesOpen}
        controller={libraryController}
        isSearchBarVisible={isSearchBarVisible}
        key={panelKey}
        onToggleSearchBar={handleToggleSearchBar}
      />
    );
  });
  const originalLocation = libraryController.originalLocation;
  const isLocatingShowInAddFolder =
    originalLocation.pendingSourceLocationAction?.kind === 'show-in-add';
  const showInAddIssue =
    originalLocation.sourceLocationIssue &&
    ADD_LOCATION_ISSUE_KINDS.has(originalLocation.sourceLocationIssue.kind)
      ? originalLocation.sourceLocationIssue
      : null;

  if (libraryController.search.selection.isReviewReady) {
    return (
      <View style={styles.screen}>
        <DriveImportReviewScreen
          authorization={authorization}
          controller={libraryController}
          onOpenLibraryFolder={onOpenLibraryFolder}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {isSessionMenuVisible ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setIsSessionMenuVisible(false);
          }}
          style={styles.menuBackdrop}
        />
      ) : null}
      <DestinationHeader
        style={styles.destinationHeader}
        title={headerModel.title}
        trailingAction={
          <View style={styles.headerActionRow}>
            {isSearchBarVisible || !libraryController.discovery.canRefresh ? (
              <View style={styles.headerActionSpacer} />
            ) : (
              <DriveDiscoveryActionButton
                accessibilityLabel={
                  libraryController.discovery.isLoading
                    ? 'Refreshing Drive'
                    : 'Refresh Drive'
                }
                iconName={
                  libraryController.discovery.isLoading
                    ? 'progress-clock'
                    : 'refresh'
                }
                isDisabled={libraryController.discovery.isLoading}
                onPress={() => {
                  setIsSessionMenuVisible(false);
                  libraryController.discovery.refresh();
                }}
              />
            )}
            <DriveDiscoveryActionButton
              accessibilityLabel={
                isSearchBarVisible ? 'Close search' : 'Search Google Drive'
              }
              iconName={isSearchBarVisible ? 'close' : 'magnify'}
              onPress={handleToggleSearchBar}
            />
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
          </View>
        }
      />
      <AddSavedFeedback
        acknowledgment={trackSavedFeedback}
        files={libraryController.savedLibrary.files}
        onOpenLibraryFolder={onOpenLibraryFolder}
        saveTo={libraryController.saveTo}
      />
      <ScrollView
        contentContainerStyle={[styles.content, scrollGutterStyles.content]}
        showsVerticalScrollIndicator={false}
        style={[styles.scrollView, scrollGutterStyles.scrollView]}
      >
        {isLocatingShowInAddFolder ? (
          <AsyncActionStatusCard
            message="This can take a moment while we check Google Drive for the file's current folder."
            title="Locating this track's folder"
          />
        ) : (
          <>
            {showInAddIssue ? (
              <FeedbackCard
                footer={
                  <OutlinedActionButton
                    label={DISMISS_LABEL}
                    onPress={originalLocation.clearSourceLocationIssue}
                    style={styles.dismissAction}
                    variant="accent"
                  />
                }
                message={showInAddIssue.message}
                title={showInAddIssue.title}
                tone="error"
              />
            ) : null}
            {renderedPanels}
          </>
        )}
        <FloatingVideoSpacer />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: appTheme.colors.pageBackground,
  },
  destinationHeader: {
    marginTop: 12,
  },
  content: {
    gap: 14,
    paddingTop: 12,
    paddingBottom: 20,
  },
  dismissAction: {
    alignSelf: 'flex-start',
  },
  headerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ACTION_ROW_GAP,
  },
  headerActionSpacer: {
    width: ACTION_BUTTON_SIZE,
    height: ACTION_BUTTON_SIZE,
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  scrollView: {
    flex: 1,
    backgroundColor: appTheme.colors.pageBackground,
  },
});
