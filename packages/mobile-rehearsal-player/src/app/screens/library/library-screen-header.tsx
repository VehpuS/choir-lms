import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { StickyHeaderHost } from '../../components/sticky-header';
import type { DriveSessionMenuController } from '../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import { SavedRehearsalLibraryHeader } from '../../library/components/saved-rehearsal-library-section/search-shell';
import type { PlaylistDetailHeaderPlaybackAction } from '../../library/playlists/utils/saved-playlist-playback-view-model';
import type { TagDetailHeaderSearchActions } from '../../library/tags/hooks/use-tag-detail-header-search-actions';
import type { LibraryHeaderSearchProps } from './library-header-search-props';

type LibraryScreenHeaderProps = {
  authorization: DriveSessionMenuController;
  createAction?: ReactNode;
  detailSearchActions: TagDetailHeaderSearchActions | null;
  headerSearchProps: LibraryHeaderSearchProps;
  isSessionMenuVisible: boolean;
  onCloseSessionMenu: () => void;
  onToggleSessionMenu: () => void;
  playlistDetailPlayback: PlaylistDetailHeaderPlaybackAction | null;
};

export const LibraryScreenHeader = ({
  authorization,
  createAction,
  detailSearchActions,
  headerSearchProps,
  isSessionMenuVisible,
  onCloseSessionMenu,
  onToggleSessionMenu,
  playlistDetailPlayback,
}: LibraryScreenHeaderProps) => {
  return (
    <>
      {isSessionMenuVisible ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCloseSessionMenu}
          style={styles.menuBackdrop}
        />
      ) : null}
      <SavedRehearsalLibraryHeader
        authorization={authorization}
        canShowSearch={headerSearchProps.canShowSearch}
        closeSearchAccessibilityLabel={
          detailSearchActions?.closeSearchAccessibilityLabel
        }
        createAction={createAction}
        handleFilterActionPress={headerSearchProps.handleFilterActionPress}
        handleSearchActionPress={headerSearchProps.handleSearchActionPress}
        hasActiveFilters={headerSearchProps.hasActiveFilters}
        headerPlaybackAction={playlistDetailPlayback}
        hideFiltersAccessibilityLabel={
          detailSearchActions?.hideFiltersAccessibilityLabel
        }
        isSessionMenuVisible={isSessionMenuVisible}
        onCloseSessionMenu={onCloseSessionMenu}
        onToggleSessionMenu={onToggleSessionMenu}
        searchAccessibilityLabel={detailSearchActions?.searchAccessibilityLabel}
        searchPanelVisibility={headerSearchProps.searchPanelVisibility}
        showFiltersAccessibilityLabel={
          detailSearchActions?.showFiltersAccessibilityLabel
        }
        style={styles.destinationHeader}
      />
      {/* Takes no room: draws the Files view's pinned header and selection
          bar over the top of the Library's ScrollView, which follows. */}
      <StickyHeaderHost />
    </>
  );
};

const styles = StyleSheet.create({
  destinationHeader: {
    marginTop: 12,
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
});
