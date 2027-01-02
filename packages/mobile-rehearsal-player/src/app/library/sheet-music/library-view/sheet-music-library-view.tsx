import {
  sheetMusicLocationKey,
  type DriveAudioSource,
} from '@org/audio-library-models';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { OverflowMenuTrigger } from '../../../components/overflow-menu-trigger';
import { RowMetaLine } from '../../../components/row-meta-line';
import { SurfaceIconButton } from '../../../components/surface-icon-button';
import { appTheme } from '../../../utils/theme';
import {
  ExplorerListRow,
  ExplorerListSurface,
} from '../../components/explorer';
import { LibraryEmptyState } from '../../components/library-empty-state';
import { OptionsMenuSheet } from '../../components/options-menu-sheet';
import type { SavedSourceSortState } from '../../components/saved-rehearsal-library-section/browse-source-group-model';
import { useComposites } from '../../composite/store/composite-store-instance';
import { SearchHighlightedText } from '../../search/components/search-highlighted-text';
import { useLibrarySelectionServices } from '../../selection/library-selection-services';
import { resolveOfflineRowLeading } from '../../offline/offline-row-mark';
import { useOfflineRevision } from '../../offline/offline-state';
import {
  getSheetMusicOfflineState,
  resolveSheetMusicOfflineActions,
} from '../saved/sheet-music-offline-menu';
import { requestLibrarySheetMusic } from '../saved/library-sheet-music-requests';
import { useSavedSheetMusic } from '../saved/saved-sheet-music-store-instance';
import { openSheetMusicRow } from './open-sheet-music-row';
import {
  buildSheetMusicLibrary,
  resolveSheetMusicNoResultsMessage,
  SAVED_SECTION_TITLE,
  selectSheetMusicRows,
  SHEET_MUSIC_EMPTY_MESSAGE,
  SHEET_MUSIC_EMPTY_TITLE,
  TRACK_ONLY_SECTION_TITLE,
  type SheetMusicLibraryRow,
} from './sheet-music-library-model';
import { resolveSheetMusicRowMenu } from './sheet-music-row-menu';
import { useSavedSheetMusicActions } from './use-saved-sheet-music-actions';
import { COPIES_SUPPORTED } from '../marked-copy/copy-tools';
import { openSheetMusicCopy } from './open-sheet-music-row';

type SheetMusicLibraryViewProps = {
  canMutateLibrary: boolean;
  searchQuery: string | null;
  sort: SavedSourceSortState;
  sources: readonly DriveAudioSource[];
};

/**
 * The Library `Sheet music` view (sheet-music-library 3.2): scores saved in
 * the library, then the ones only on tracks and composites, each with a tap
 * that opens it and a way to copy it to the library.
 */
export const SheetMusicLibraryView = ({
  canMutateLibrary,
  searchQuery,
  sort,
  sources,
}: SheetMusicLibraryViewProps) => {
  const { acknowledge, files } = useLibrarySelectionServices();
  const composites = useComposites();
  const saved = useSavedSheetMusic();
  // Re-render when a kept file's state changes.
  useOfflineRevision();
  const actions = useSavedSheetMusicActions({ acknowledge, files });
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const { fileLinks, folders } = files;
  const library = useMemo(
    () =>
      buildSheetMusicLibrary({
        composites,
        placement: { fileLinks, folders },
        saved,
        // An adjusted track reads its original's list, so it holds none itself.
        tracks: sources.filter(({ adjustment }) => adjustment === undefined),
      }),
    [composites, fileLinks, folders, saved, sources],
  );
  const rows = useMemo(
    () => selectSheetMusicRows(library, { query: searchQuery, sort }),
    [library, searchQuery, sort],
  );
  const noResults = resolveSheetMusicNoResultsMessage(searchQuery, rows);

  const copyToLibrary = (row: SheetMusicLibraryRow) => {
    const [owner] = row.owners;

    requestLibrarySheetMusic({
      kind: 'copy',
      onNote: acknowledge,
      ownerName: row.owners.length === 1 && owner ? owner.name : 'Each track',
      source: row.source,
    });
  };

  if (library.saved.length + library.trackOnly.length === 0) {
    return (
      <LibraryEmptyState
        message={SHEET_MUSIC_EMPTY_MESSAGE}
        title={SHEET_MUSIC_EMPTY_TITLE}
      />
    );
  }

  const renderRow = (row: SheetMusicLibraryRow) => (
    <View key={sheetMusicLocationKey(row.source.location)}>
      <ExplorerListRow
        actions={
          row.saved ? null : (
            <SurfaceIconButton
              accessibilityLabel={`Copy ${row.name} to library`}
              disabled={!canMutateLibrary}
              icon="folder-plus-outline"
              onPress={() => copyToLibrary(row)}
              size={COPY_ICON_SIZE}
              style={styles.copyButton}
            />
          )
        }
        leadingIcon={
          <AppIcon
            color={appTheme.colors.textFaint}
            name={row.isExternal ? 'open-in-new' : 'sheet-music-outline'}
            size={18}
          />
        }
        metadata={
          <RowMetaLine
            leading={
              row.saved
                ? resolveOfflineRowLeading(getSheetMusicOfflineState(row.saved))
                : undefined
            }
            text={row.meta}
          />
        }
        onPress={() => openSheetMusicRow(row)}
        overflowTrigger={
          <OverflowMenuTrigger
            accessibilityLabel={`${row.name} options`}
            onPress={() => setMenuKey(row.key)}
            style={styles.overflow}
          />
        }
        title={
          <SearchHighlightedText
            numberOfLines={1}
            query={searchQuery}
            style={styles.title}
            text={row.name}
          />
        }
      />
      <OptionsMenuSheet
        actions={resolveSheetMusicRowMenu(row, {
          canMutateLibrary,
          getOfflineActions: (score) =>
            resolveSheetMusicOfflineActions(score, acknowledge),
          onAddToTracks: ({ source }) =>
            requestLibrarySheetMusic({
              kind: 'add-to-tracks',
              onNote: acknowledge,
              source,
            }),
          onCopyToLibrary: copyToLibrary,
          onMove: actions.move,
          onRemove: actions.remove,
          onRename: actions.rename,
          onSaveCopy: COPIES_SUPPORTED ? openSheetMusicCopy : undefined,
        }).map((action) => ({
          ...action,
          onPress: () => {
            setMenuKey(null);
            action.onPress();
          },
        }))}
        isVisible={menuKey === row.key}
        onClose={() => setMenuKey(null)}
        title={row.name}
      />
    </View>
  );

  return (
    <View style={styles.group}>
      {noResults ? <Text style={styles.hint}>{noResults}</Text> : null}
      {[
        { rows: rows.saved, title: SAVED_SECTION_TITLE },
        { rows: rows.trackOnly, title: TRACK_ONLY_SECTION_TITLE },
      ]
        .filter((section) => section.rows.length > 0)
        .map((section) => (
          <View key={section.title} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {`${section.title} (${section.rows.length})`}
            </Text>
            <ExplorerListSurface>
              {section.rows.map(renderRow)}
            </ExplorerListSurface>
          </View>
        ))}
      {actions.dialogs}
    </View>
  );
};

const COPY_ICON_SIZE = 18;

const styles = StyleSheet.create({
  // The row draws its own hairlines; a ring would read as a second border.
  copyButton: { borderWidth: 0 },
  group: { gap: appTheme.space.lg },
  heading: { ...appTheme.type.kicker, color: appTheme.colors.textMuted },
  hint: { ...appTheme.type.rowMeta, color: appTheme.colors.textMuted },
  overflow: { position: 'relative', right: 0, top: 0 },
  section: { gap: appTheme.space.xs },
  title: { ...appTheme.type.rowTitle, color: appTheme.colors.text },
});
