import type { ExplorerBreadcrumbItem } from '../../components/explorer/model';
import { describeFolderNavigationEyebrow } from '../../components/folder-browser/model/navigation';
import type { useRehearsalLibraryController } from '../../saved-rehearsal-library/use-rehearsal-library-controller';
import {
  shouldShowDriveLoadingRows,
  shouldShowDriveStatusCard,
} from '../utils/drive-discovery-layout';
import {
  buildDriveDiscoveryExplorerState,
  type DriveDiscoveryExplorerState,
} from './drive-discovery-panel-model';
import {
  getDriveSearchSummary,
  type DriveSearchSummary,
} from '../utils/drive-search-summary-model';

/** What a Drive root belongs to, as every Drive folder browser says it. */
const DRIVE_ROOT_EYEBROW = 'Google Drive';
const SEARCH_SCOPE_EYEBROW = 'Current search scope';

export type DriveDiscoveryPanelViewModel = {
  activeStatusCopy: ReturnType<
    typeof useRehearsalLibraryController
  >['discovery']['statusCopy'];
  breadcrumbs: ExplorerBreadcrumbItem[];
  currentTitle: string;
  explorerRows: DriveDiscoveryExplorerState['rows'];
  highlightQuery: string | null;
  isSearchMode: boolean;
  isStatusLoading: boolean;
  navigationEyebrow: string;
  onGoBack: () => void;
  onOpenFolder: ReturnType<
    typeof useRehearsalLibraryController
  >['discovery']['openFolder'];
  onReturnToSearchResults?: () => void;
  searchSummary: DriveSearchSummary | null;
  selectionResultCount: number;
  shouldShowLoadingRows: boolean;
  shouldShowStatusCard: boolean;
};

export const buildDriveDiscoveryPanelViewModel = (options: {
  controller: ReturnType<typeof useRehearsalLibraryController>;
}): DriveDiscoveryPanelViewModel => {
  const { controller } = options;
  const isSearchMode = controller.search.isSearchMode;
  const explorerState = buildDriveDiscoveryExplorerState({
    browseFolders: controller.discovery.browseSnapshot.folders,
    browsePlayableSources: controller.discovery.playableSources,
    browseUnavailableSources: controller.discovery.unavailableSources,
    currentLocation: controller.discovery.currentLocation,
    isSearchMode,
    navigationStack: controller.discovery.navigationStack,
    searchQuery: controller.search.activeSearchQuery,
    searchResults: controller.search.results,
  });
  const activeStatusCopy = isSearchMode
    ? controller.search.statusCopy
    : controller.discovery.statusCopy;
  const isStatusLoading = isSearchMode
    ? controller.search.isLoading
    : controller.discovery.isLoading;
  const shouldShowStatusCard = shouldShowDriveStatusCard(
    isStatusLoading,
    activeStatusCopy.tone,
    isSearchMode,
    explorerState.rows.length > 0,
  );
  const searchResults = controller.search.results;
  const resultFolderCount = searchResults.filter(
    (result) => result.kind === 'folder',
  ).length;
  const searchSummary = getDriveSearchSummary({
    hasIssue: activeStatusCopy.tone === 'error',
    isLoading: isStatusLoading,
    isSearchActive: isSearchMode,
    resultFolderCount,
    resultTrackCount: searchResults.length - resultFolderCount,
    unavailableCount: controller.search.unavailableSources.length,
  });
  const parentLocationIndex = controller.discovery.navigationStack.length - 2;

  return {
    activeStatusCopy,
    breadcrumbs: explorerState.breadcrumbs.map(
      (breadcrumb: DriveDiscoveryExplorerState['breadcrumbs'][number]) => {
        return {
          isCurrent: breadcrumb.isCurrent,
          key: breadcrumb.key,
          label: breadcrumb.label,
          onPress: breadcrumb.isCurrent
            ? undefined
            : () => {
                controller.discovery.goToLocation(breadcrumb.locationIndex);
              },
        };
      },
    ),
    currentTitle: explorerState.currentTitle,
    explorerRows: explorerState.rows,
    highlightQuery: isSearchMode ? controller.search.activeSearchQuery : null,
    isSearchMode,
    isStatusLoading,
    navigationEyebrow: isSearchMode
      ? SEARCH_SCOPE_EYEBROW
      : describeFolderNavigationEyebrow(
          controller.discovery.navigationStack.at(-2)?.name,
          DRIVE_ROOT_EYEBROW,
        ),
    onGoBack: () => {
      if (parentLocationIndex < 0) {
        return;
      }

      controller.discovery.goToLocation(parentLocationIndex);
    },
    onOpenFolder: controller.discovery.openFolder,
    onReturnToSearchResults: controller.discovery.canReturnToSearchResults
      ? controller.discovery.returnToSearchResults
      : undefined,
    searchSummary,
    selectionResultCount: controller.search.selection.canSelect
      ? controller.search.results.length
      : 0,
    shouldShowLoadingRows: shouldShowDriveLoadingRows({
      isLoading: isStatusLoading,
      rowCount: explorerState.rows.length,
    }),
    shouldShowStatusCard,
  };
};
