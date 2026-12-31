import type { Playlist } from '@org/audio-library-models';
import type { AppIconName } from '../../../../components/app-icon/model';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { QueueMovePositionDialog } from '../../../../components/queue-move-position-dialog';
import { AppIcon } from '../../../../components/app-icon';
import { ReorderableList } from '../../../../components/reorderable-list';
import { RowMetaLine } from '../../../../components/row-meta-line';
import { StickyHeaderSlot } from '../../../../components/sticky-header';
import { appTheme } from '../../../../utils/theme';
import {
  ExplorerListRow,
  ExplorerListSurface,
} from '../../../components/explorer';
import { savedPlaylistSectionStyles as styles } from '../../../components/saved-playlist-section-styles';
import { usePlaylistDetailSelection } from '../../../selection/use-playlist-detail-selection';
import { PlaylistDetailRowControls } from './playlist-detail-row-controls';

type PlaylistEntry = Playlist['items'][number];

const DEFAULT_PLAYLIST_ADD_ITEMS_ACTION_LABEL = 'Add items';
const SELECTION_ROW_GLYPH_SIZE = 20;
const ENTRY_KIND_ICONS: Record<PlaylistEntry['kind'], AppIconName> = {
  composite: 'tune-variant',
  loop: 'repeat',
  track: 'music-note-outline',
};

export const SavedPlaylistDetailItemsList = (props: {
  addItemsActionLabel: string | null;
  currentPlaylistEntryId: string | null;
  detailEntries: PlaylistEntry[];
  emptyStateMessage: string;
  getCurrentScrollOffsetY: () => number;
  getItemDetailLabel: (entry: PlaylistEntry) => string;
  isItemPlayable: (entry: PlaylistEntry) => boolean;
  isMutating: boolean;
  onAddItems?: () => void;
  onCommitReorder: () => void;
  onMoveItem: (
    fromIndex: number,
    toIndex: number,
    options?: { persist?: boolean },
  ) => void;
  onPlayPlaylistEntry: (entryId: string) => void;
  onRemoveItem: (entryId: string) => void;
  onReorderDragActiveChange: (isActive: boolean) => void;
  onReorderDragMove: (moveY: number) => void;
  onToggleCurrentPlayback: () => void;
  playbackToggleDisabled: boolean;
  playbackToggleLabel: string;
  /** The playlist these entries belong to, for bulk removal. */
  playlist: Pick<Playlist, 'id' | 'name'> | null;
}) => {
  const selection = usePlaylistDetailSelection({
    entries: props.detailEntries,
    playlist: props.playlist,
  });
  const [activeOptionsEntryId, setActiveOptionsEntryId] = useState<
    string | null
  >(null);
  const [activeMovePositionEntryId, setActiveMovePositionEntryId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setActiveOptionsEntryId((currentEntryId) => {
      if (!currentEntryId) {
        return currentEntryId;
      }

      return props.detailEntries.some((entry) => entry.id === currentEntryId)
        ? currentEntryId
        : null;
    });

    setActiveMovePositionEntryId((currentEntryId) => {
      if (!currentEntryId) {
        return currentEntryId;
      }

      return props.detailEntries.some((entry) => entry.id === currentEntryId)
        ? currentEntryId
        : null;
    });
  }, [props.detailEntries]);

  useEffect(() => {
    return () => {
      props.onReorderDragActiveChange(false);
    };
  }, [props.onReorderDragActiveChange]);

  const activeMovePositionEntry = props.detailEntries.find((entry) => {
    return entry.id === activeMovePositionEntryId;
  });
  const activeMovePositionIndex = activeMovePositionEntry
    ? props.detailEntries.findIndex((entry) => {
        return entry.id === activeMovePositionEntry.id;
      })
    : -1;
  const addItemsActionLabel =
    props.addItemsActionLabel ?? DEFAULT_PLAYLIST_ADD_ITEMS_ACTION_LABEL;

  return (
    <View style={styles.group}>
      <StickyHeaderSlot style={styles.group}>
        <View style={styles.itemsHeaderRow}>
          <Text style={styles.itemsHeading}>
            Items ({props.detailEntries.length})
          </Text>
          {props.onAddItems && !selection.isActive ? (
            <OutlinedActionButton
              disabled={props.isMutating}
              icon="plus"
              label={addItemsActionLabel}
              onPress={props.onAddItems}
            />
          ) : null}
          {selection.entryButton}
        </View>
        {selection.selectionBar}
      </StickyHeaderSlot>
      {props.detailEntries.length === 0 ? (
        <View style={styles.playlistRowShell}>
          <Text style={styles.emptyMessage}>{props.emptyStateMessage}</Text>
        </View>
      ) : selection.isActive ? (
        // Selecting swaps the row controls for plain selectable rows, which
        // is what turns reordering off while a selection is open.
        <ExplorerListSurface>
          {props.detailEntries.map((entry) => (
            <ExplorerListRow
              key={entry.id}
              leadingIcon={
                <AppIcon
                  color={appTheme.colors.icon}
                  name={ENTRY_KIND_ICONS[entry.kind]}
                  size={SELECTION_ROW_GLYPH_SIZE}
                />
              }
              metadata={<RowMetaLine text={props.getItemDetailLabel(entry)} />}
              selection={selection.getRowSelection(entry)}
              title={
                <Text numberOfLines={1} style={styles.itemTitle}>
                  {entry.title}
                </Text>
              }
            />
          ))}
        </ExplorerListSurface>
      ) : (
        <ReorderableList
          disabled={props.isMutating}
          getKey={(entry) => entry.id}
          getLabel={(entry) => entry.title}
          getScrollOffsetY={props.getCurrentScrollOffsetY}
          items={props.detailEntries}
          onCommit={props.onCommitReorder}
          onDragActiveChange={props.onReorderDragActiveChange}
          onDragMove={props.onReorderDragMove}
          onMove={props.onMoveItem}
          renderItem={(entry, { controls, index }) => {
            const isPlayable = props.isItemPlayable(entry);

            return (
              <View
                style={[
                  styles.itemRow,
                  index < props.detailEntries.length - 1
                    ? styles.itemRowSeparated
                    : undefined,
                  !isPlayable ? styles.itemRowUnavailable : undefined,
                ]}
              >
                <PlaylistDetailRowControls
                  entryId={entry.id}
                  entryTitle={entry.title}
                  isCurrentEntry={props.currentPlaylistEntryId === entry.id}
                  isItemPlayable={isPlayable}
                  isMenuVisible={activeOptionsEntryId === entry.id}
                  isMutating={props.isMutating}
                  itemCount={props.detailEntries.length}
                  metadataLabel={props.getItemDetailLabel(entry)}
                  onCloseMenu={() => {
                    setActiveOptionsEntryId(null);
                  }}
                  onLongPressRow={() => {
                    selection.getRowSelection(entry).onEnter();
                  }}
                  onPlayItem={() => {
                    props.onPlayPlaylistEntry(entry.id);
                  }}
                  onRemoveItem={props.onRemoveItem}
                  onRequestMoveToPosition={(entryId) => {
                    setActiveMovePositionEntryId(entryId);
                  }}
                  onShowMenu={() => {
                    setActiveOptionsEntryId(entry.id);
                  }}
                  onToggleCurrentPlayback={props.onToggleCurrentPlayback}
                  playbackToggleDisabled={props.playbackToggleDisabled}
                  playbackToggleLabel={props.playbackToggleLabel}
                  reorderControls={controls}
                />
              </View>
            );
          }}
        />
      )}

      {selection.bulkNodes}

      {activeMovePositionEntry ? (
        <QueueMovePositionDialog
          bodyText={`Choose a new playlist position for ${activeMovePositionEntry.title}. Playlist detail stays open while this running order updates.`}
          currentIndex={activeMovePositionIndex}
          isVisible
          itemCount={props.detailEntries.length}
          itemTitle={activeMovePositionEntry.title}
          onCancel={() => {
            setActiveMovePositionEntryId(null);
          }}
          onSubmit={(targetIndex: number) => {
            if (
              activeMovePositionIndex >= 0 &&
              activeMovePositionIndex !== targetIndex
            ) {
              props.onMoveItem(activeMovePositionIndex, targetIndex, {
                persist: true,
              });
            }

            setActiveMovePositionEntryId(null);
          }}
        />
      ) : null}
    </View>
  );
};
