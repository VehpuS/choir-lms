import { aggregateRehearsalLibraryTags } from '@org/audio-library-runtime';
import { cloneElement, useMemo } from 'react';

import { useComposites } from '../../composite/store/composite-store-instance';
import { SavedTagsList } from '../../tags/components/saved-tags-list';
import {
  resolveFreshEntityForTagEditor,
  shouldRenderFilesExplorer,
  shouldRenderFilesLoopBuilder,
  shouldRenderSavedTagsList,
  resolveViewSources,
  YOUTUBE_VIEW_EMPTY_MESSAGE,
} from './browse-content-model';
import type { SavedRehearsalLibraryBrowseContentProps } from './browse-content-types';
import { BrowsePlaylistCards } from './browse-playlist-cards';
import { BrowseSourceGroup } from './browse-source-group';
import { resolveFilesPlaylistAddMode } from './files-playlist-add-mode';
import { SavedRehearsalLibraryFilesView } from './files-view';
import { LibraryViewEmptyMessage, SearchNoResults } from './search-no-results';
import { useTracksRename } from './use-tracks-rename';

export const SavedRehearsalLibraryBrowseContent = ({
  activePlayableItem,
  authorization,
  canMutateLibrary,
  canMutateLoops,
  canMutatePlaylists,
  canQueueAsNext,
  libraryFiles,
  isLoopMutating,
  isPlaybackPreparing,
  isPlaylistMutating,
  isSavedLibraryMutating,
  loopSection,
  loopState,
  openLoopBuilderForSource,
  originalLocationActions,
  pendingLoopBuilderSourceId,
  pendingSourceId,
  playbackIssue,
  playbackState,
  playlistSection,
  playlistState,
  queuePlayableItemNext,
  queuePlayableItemUpNext,
  removeLoop,
  removeSource,
  removeSourceWithoutConfirmation,
  savedLibraryIssue,
  savedLibrarySources,
  savedLoops,
  savedPlaylists,
  selectedTrack,
  selectedView,
  savedSourceTitle,
  searchState,
  visibleSections,
  onDoneAddingFilesPlaylistItems,
  onOpenFilesAddItemsForPlaylist,
  onOpenFolderTagEditor,
  onOpenPlaylistTagEditor,
  onPlaylistRenameVisibilityChange,
  onOpenLoopTagEditor,
  onOpenSourceTagEditor,
  onSelectTag,
  onShowLibraryFilesSuccessFeedback,
  togglePlaylistPlayback,
  togglePlayableItemPlayback,
  toggleActivePlayback,
  toggleItemQueuePlayback,
  toggleSourcePlayback,
  trackPlaylistMenu,
}: SavedRehearsalLibraryBrowseContentProps) => {
  const playlistDetailOpenContext =
    selectedView === 'files'
      ? {
          originFilesFolderId: libraryFiles.explorer?.currentFolder.id ?? null,
          originFilesFolderName:
            libraryFiles.explorer?.currentFolder.name ?? null,
          originView: selectedView,
        }
      : {
          originView: selectedView,
        };

  const shouldRenderLoopSectionInFiles = shouldRenderFilesLoopBuilder({
    activeLibrarySearchQuery: searchState.activeLibrarySearchQuery,
    selectedTrack,
    selectedView,
  });

  const savedComposites = useComposites();
  // YouTube videos list under `YouTube`, not `Tracks` (youtube-track-type 2.2).
  const viewSources = resolveViewSources(
    selectedView,
    searchState.visibleSavedLibrarySources,
  );
  const tracksRename = useTracksRename({
    files: libraryFiles,
    onShowSuccessFeedback: onShowLibraryFilesSuccessFeedback,
  });
  const tagUsage = useMemo(() => {
    return aggregateRehearsalLibraryTags({
      entityCollections: {
        loops: savedLoops,
        playlists: savedPlaylists,
        sources: savedLibrarySources,
      },
      folders: libraryFiles.folders,
    });
  }, [libraryFiles.folders, savedLibrarySources, savedLoops, savedPlaylists]);

  if (shouldRenderSavedTagsList(selectedView)) {
    return (
      <SavedTagsList
        onSelectTag={onSelectTag}
        searchQuery={searchState.activeLibrarySearchQuery}
        sortState={searchState.tagsSortState}
        tagUsage={tagUsage}
      />
    );
  }

  if (shouldRenderFilesExplorer(selectedView)) {
    return (
      <>
        <SavedRehearsalLibraryFilesView
          playbackIssue={playbackIssue}
          activePlayableItem={activePlayableItem}
          authorization={authorization}
          canMutateLibrary={canMutateLibrary}
          canMutateLoops={canMutateLoops}
          canMutatePlaylists={canMutatePlaylists}
          canQueueAsNext={canQueueAsNext}
          files={libraryFiles}
          isLoopBuilderPreparing={pendingLoopBuilderSourceId !== null}
          isLoopMutating={isLoopMutating}
          isPlaylistMutating={isPlaylistMutating}
          isSavedLibraryMutating={isSavedLibraryMutating}
          pendingLoopBuilderSourceId={pendingLoopBuilderSourceId}
          onEditLoop={loopState.openLoopEditor}
          onOpenLoopBuilderForSource={openLoopBuilderForSource}
          onOpenLoopPlaylistSelector={
            trackPlaylistMenu.openLoopPlaylistSelector
          }
          originalLocationActions={originalLocationActions}
          playback={{
            isPreparing: isPlaybackPreparing,
            onStartPlaylist: (playlist) => {
              void togglePlaylistPlayback({
                loops: savedLoops,
                mode: 'ordered',
                playlist,
                sources: savedLibrarySources,
              });
            },
            onToggleActivePlayback: () => {
              void toggleActivePlayback();
            },
            state: playbackState,
          }}
          playlistAddMode={resolveFilesPlaylistAddMode({
            canMutatePlaylists,
            isPlaylistMutating,
            isSavedLibraryMutating,
            onDone: onDoneAddingFilesPlaylistItems,
            playlistState,
            savedComposites,
            savedLibrarySources,
            savedLoops,
          })}
          onOpenPlaylist={(playlistId) => {
            playlistState.openPlaylistDetail(
              playlistId,
              playlistDetailOpenContext,
            );
          }}
          onOpenPlaylistAddItems={(playlistId) => {
            onOpenFilesAddItemsForPlaylist({
              playlistId,
              preferredFolderId:
                libraryFiles.explorer?.currentFolder.id ?? null,
            });
          }}
          onOpenFolderTagEditor={onOpenFolderTagEditor}
          onOpenPlaylistTagEditor={onOpenPlaylistTagEditor}
          onPlaylistRenameVisibilityChange={onPlaylistRenameVisibilityChange}
          onOpenSourcePlaylistSelector={
            trackPlaylistMenu.openSourcePlaylistSelector
          }
          onOpenSourceTagEditor={(source) => {
            onOpenSourceTagEditor(
              resolveFreshEntityForTagEditor(savedLibrarySources, source.id) ??
                source,
            );
          }}
          onOpenLoopTagEditor={(loopId) => {
            const loop = resolveFreshEntityForTagEditor(savedLoops, loopId);

            if (!loop) {
              return;
            }

            onOpenLoopTagEditor(loop);
          }}
          onQueuePlayableItemNext={queuePlayableItemNext}
          onQueuePlayableItemUpNext={queuePlayableItemUpNext}
          onRemoveSource={removeSourceWithoutConfirmation}
          onRemoveLoop={removeLoop}
          onRemovePlaylist={playlistState.handleDeletePlaylist}
          onViewTrackLoops={loopState.openTrackLoopView}
          onShowSuccessFeedback={onShowLibraryFilesSuccessFeedback}
          searchState={{
            activeSearchQuery: searchState.activeLibrarySearchQuery,
            entityFilter: searchState.entityFilter,
            filesOpenedAtByNodeKey: searchState.filesOpenedAtByNodeKey,
            filesSearchScope: searchState.filesSearchScope,
            filesSortDirection: searchState.filesSortDirection,
            filesSortMode: searchState.filesSortMode,
            recordFilesEntryOpened: searchState.recordFilesEntryOpened,
            selectedTagFilters: searchState.selectedTagFilters,
            tagFilterMatchMode: searchState.tagFilterMatchMode,
          }}
          onTogglePlayableItemPlayback={togglePlayableItemPlayback}
          onToggleSourcePlayback={toggleSourcePlayback}
        />
        {shouldRenderLoopSectionInFiles
          ? cloneElement(loopSection, { isBuilderFocused: true })
          : null}
      </>
    );
  }

  return (
    <>
      {visibleSections.showPlaylistCards ? (
        <BrowsePlaylistCards
          canMutatePlaylists={canMutatePlaylists}
          isPlaylistMutating={isPlaylistMutating}
          loops={savedLoops}
          onOpenFilesAddItemsForPlaylist={(playlistId) => {
            onOpenFilesAddItemsForPlaylist({
              playlistId,
            });
          }}
          onOpenPlaylistTagEditor={onOpenPlaylistTagEditor}
          openPlaylist={(playlistId) => {
            playlistState.openPlaylistDetail(
              playlistId,
              playlistDetailOpenContext,
            );
          }}
          playlistCards={searchState.visiblePlaylistCards}
          playlistState={playlistState}
          savedLibrarySources={savedLibrarySources}
          savedPlaylists={savedPlaylists}
          searchQuery={searchState.activeLibrarySearchQuery}
          togglePlaylistPlayback={togglePlaylistPlayback}
        />
      ) : null}
      {visibleSections.showSourceGroup ? (
        <BrowseSourceGroup
          activePlayableItem={activePlayableItem}
          canMutateLibrary={canMutateLibrary}
          canMutateLoops={canMutateLoops}
          canMutatePlaylists={canMutatePlaylists}
          canQueueAsNext={canQueueAsNext}
          isDriveSessionDisconnected={
            authorization !== undefined &&
            authorization.authState.status !== 'authorized'
          }
          canReconnectSource={Boolean(
            authorization?.canStartAuthorization && !authorization.isBusy,
          )}
          onReconnectSource={() => {
            void authorization?.startAuthorization();
          }}
          originalLocationActions={originalLocationActions}
          isLoopMutating={isLoopMutating}
          isPlaybackPreparing={isPlaybackPreparing}
          isPlaylistMutating={isPlaylistMutating}
          isSavedLibraryMutating={isSavedLibraryMutating}
          onOpenLoopBuilderForSource={openLoopBuilderForSource}
          onOpenSourceTagEditor={onOpenSourceTagEditor}
          onRenameSource={tracksRename.onRenameSource}
          openSourcePlaylistSelector={
            trackPlaylistMenu.openSourcePlaylistSelector
          }
          openTrackLoopView={loopState.openTrackLoopView}
          pendingLoopBuilderSourceId={pendingLoopBuilderSourceId}
          pendingSourceId={pendingSourceId}
          playbackIssue={playbackIssue}
          playbackState={playbackState}
          queuePlayableItemNext={queuePlayableItemNext}
          queuePlayableItemUpNext={queuePlayableItemUpNext}
          removeSource={removeSource}
          savedLibraryIssue={savedLibraryIssue}
          savedLoops={savedLoops}
          savedSourceTitle={savedSourceTitle}
          searchQuery={searchState.activeLibrarySearchQuery}
          sources={viewSources}
          toggleItemQueuePlayback={toggleItemQueuePlayback}
          toggleSourcePlayback={toggleSourcePlayback}
        />
      ) : null}
      {visibleSections.showLoopSection ? loopSection : null}
      {visibleSections.showPlaylistSection ? playlistSection : null}
      <SearchNoResults
        query={searchState.activeLibrarySearchQuery}
        resultCounts={{
          files: 0,
          loops: searchState.visibleSavedLoops.length,
          playlists: searchState.visiblePlaylistCards.length,
          tracks: viewSources.length,
          youtube: viewSources.length,
        }}
        view={selectedView}
      />
      {selectedView === 'youtube' &&
      viewSources.length === 0 &&
      !searchState.activeLibrarySearchQuery ? (
        <LibraryViewEmptyMessage message={YOUTUBE_VIEW_EMPTY_MESSAGE} />
      ) : null}
      {tracksRename.renameDialog}
    </>
  );
};
