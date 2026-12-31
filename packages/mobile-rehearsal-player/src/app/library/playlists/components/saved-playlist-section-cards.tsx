import { formatSectionCount } from '../../components/saved-rehearsal-library-section/section-count-label';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { CompactPlaybackAction } from '../../../components/compact-playback-action';
import { OverflowMenuTrigger } from '../../../components/overflow-menu-trigger';
import { RowMetaLine } from '../../../components/row-meta-line';
import { appTheme } from '../../../utils/theme';
import {
  ExplorerListRow,
  ExplorerListSurface,
} from '../../components/explorer';
import { FeedbackCard } from '../../components/feedback-card';
import { StickyHeaderSlot } from '../../../components/sticky-header';
import { useLibraryEntitySelection } from '../../selection/use-library-entity-selection';
import { SearchHighlightedText } from '../../search/components/search-highlighted-text';
import {
  getSavedPlaylistCardPlayAction,
  resolveSavedPlaylistCardRenameTarget,
  type SavedPlaylistCard,
} from '../utils/saved-playlist-card-view-model';
import type { PlaylistDraftIssue } from '../utils/saved-playlist-view-model';
import {
  PlaylistOptionsMenuSurface,
  PlaylistRenameDialog,
} from './playlist-rename-dialog';

export const SavedPlaylistIssueCard = ({
  issue,
}: {
  issue: PlaylistDraftIssue | null;
}) => {
  if (!issue) {
    return null;
  }

  return (
    <FeedbackCard
      message={issue.message}
      size="compact"
      title={issue.title}
      tone="error"
    />
  );
};

export const SavedPlaylistCardsList = (props: {
  cardRenameIssue: PlaylistDraftIssue | null;
  cardRenamePlaylistId: string | null;
  cardRenamePlaylistName: string;
  canMutatePlaylists: boolean;
  highlightQuery?: string | null;
  isMutating: boolean;
  onAddItemsToPlaylist?: (playlistId: string) => void;
  onBeginRenamePlaylist: (playlistId: string) => void;
  onCancelRenamePlaylist: () => void;
  onDeletePlaylist: (playlistId: string) => void;
  onEditPlaylistTags: (playlistId: string) => void;
  onRenamePlaylistNameChange: (value: string) => void;
  onSubmitRenamePlaylist: () => void;
  playlistCards: SavedPlaylistCard[];
  /** All saved playlists, so the heading can read `1 of 3` while filtered. */
  totalPlaylistCount?: number;
  selectedPlaylistId?: string | null;
  onPlayPlaylist: (playlistId: string) => void;
  onSelectPlaylist: (playlistId: string) => void;
}) => {
  const [optionsPlaylistId, setOptionsPlaylistId] = useState<string | null>(
    null,
  );

  const selection = useLibraryEntitySelection({
    rows: useMemo(
      () =>
        props.playlistCards.map(({ playlist }) => ({
          id: playlist.id,
          kind: 'playlist' as const,
        })),
      [props.playlistCards],
    ),
    surface: 'playlists',
  });

  if (props.playlistCards.length === 0) {
    return null;
  }

  const selectedOptionsPlaylist = props.playlistCards.find((playlistCard) => {
    return playlistCard.playlist.id === optionsPlaylistId;
  });
  const selectedCardRenameTarget = resolveSavedPlaylistCardRenameTarget(
    props.playlistCards,
    props.cardRenamePlaylistId,
  );

  return (
    <View style={styles.surface}>
      <StickyHeaderSlot style={styles.surface}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            Playlists (
            {formatSectionCount(
              props.playlistCards.length,
              props.totalPlaylistCount ?? props.playlistCards.length,
            )}
            )
          </Text>
          {selection.entryButton}
        </View>
        {selection.selectionBar}
      </StickyHeaderSlot>
      <ExplorerListSurface>
        {props.playlistCards.map((playlistCard) => {
          const playAction = getSavedPlaylistCardPlayAction(
            playlistCard.playlist,
          );

          return (
            <View key={playlistCard.playlist.id}>
              <ExplorerListRow
                actions={
                  <CompactPlaybackAction
                    accessibilityLabel={playAction.accessibilityLabel}
                    disabled={playAction.disabled}
                    iconName="play"
                    onPress={() => {
                      props.onPlayPlaylist(playlistCard.playlist.id);
                    }}
                    variant="row"
                  />
                }
                leadingIcon={
                  <AppIcon
                    color={appTheme.colors.icon}
                    name="playlist-music-outline"
                    size={LEADING_GLYPH_SIZE}
                  />
                }
                message={
                  playlistCard.previewLabel ? (
                    <Text numberOfLines={1} style={styles.rowPreviewLabel}>
                      {playlistCard.previewLabel}
                    </Text>
                  ) : null
                }
                metadata={<RowMetaLine text={playlistCard.detailLabel} />}
                onPress={() => {
                  props.onSelectPlaylist(playlistCard.playlist.id);
                }}
                selection={selection.getRowSelection({
                  id: playlistCard.playlist.id,
                  kind: 'playlist',
                })}
                overflowTrigger={
                  <OverflowMenuTrigger
                    accessibilityLabel={`${playlistCard.playlist.name} options`}
                    disabled={!props.canMutatePlaylists || props.isMutating}
                    onPress={() => {
                      setOptionsPlaylistId(playlistCard.playlist.id);
                    }}
                    style={styles.rowOverflowTrigger}
                  />
                }
                title={
                  <SearchHighlightedText
                    numberOfLines={1}
                    query={props.highlightQuery ?? null}
                    style={styles.rowTitle}
                    text={playlistCard.playlist.name}
                  />
                }
              />
            </View>
          );
        })}
      </ExplorerListSurface>
      {selection.bulkNodes}
      <PlaylistOptionsMenuSurface
        isMutating={props.isMutating || !props.canMutatePlaylists}
        isVisible={selectedOptionsPlaylist !== undefined}
        onAddItems={() => {
          if (!selectedOptionsPlaylist || !props.onAddItemsToPlaylist) {
            return;
          }

          setOptionsPlaylistId(null);
          props.onAddItemsToPlaylist(selectedOptionsPlaylist.playlist.id);
        }}
        onClose={() => {
          setOptionsPlaylistId(null);
        }}
        onEditTags={() => {
          if (!selectedOptionsPlaylist) {
            return;
          }

          setOptionsPlaylistId(null);
          props.onEditPlaylistTags(selectedOptionsPlaylist.playlist.id);
        }}
        onRemove={() => {
          if (!selectedOptionsPlaylist) {
            return;
          }

          setOptionsPlaylistId(null);
          props.onDeletePlaylist(selectedOptionsPlaylist.playlist.id);
        }}
        onRename={() => {
          if (!selectedOptionsPlaylist) {
            return;
          }

          setOptionsPlaylistId(null);
          props.onBeginRenamePlaylist(selectedOptionsPlaylist.playlist.id);
        }}
        playlistName={selectedOptionsPlaylist?.playlist.name ?? ''}
      />
      <PlaylistRenameDialog
        isMutating={props.isMutating}
        isVisible={selectedCardRenameTarget !== null}
        issue={props.cardRenameIssue}
        onCancel={props.onCancelRenamePlaylist}
        onChange={props.onRenamePlaylistNameChange}
        onSubmit={props.onSubmitRenamePlaylist}
        playlistName={selectedCardRenameTarget?.playlistName ?? ''}
        value={props.cardRenamePlaylistName}
      />
    </View>
  );
};

export { SavedPlaylistDetailCard } from './saved-playlist-detail-card';

const LEADING_GLYPH_SIZE = 20;

const styles = StyleSheet.create({
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listTitle: {
    ...appTheme.type.kicker,
    flex: 1,
    color: appTheme.colors.textMuted,
  },
  rowOverflowTrigger: {
    position: 'relative',
    top: 0,
    right: 0,
  },
  rowPreviewLabel: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textFaint,
    lineHeight: 17,
  },
  rowTitle: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
  surface: {
    gap: appTheme.space.sm,
  },
});
