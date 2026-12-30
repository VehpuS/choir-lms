import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FloatingVideoSpacer } from '../../components/floating-video/floating-video-spacer';
import { darkScrollbarStyle } from '../../components/dark-scrollbar';
import { DestinationHeader } from '../../components/destination-header';
import { useEscapeToDismiss } from '../../components/escape-to-dismiss/use-escape-to-dismiss';
import { useFocusOnMount } from '../../components/focus-on-mount/use-focus-on-mount';
import { scrollGutterStyles } from '../../components/scroll-gutter';
import { SegmentedControl } from '../../components/segmented-control';
import { SurfaceIconButton } from '../../components/surface-icon-button';
import type {
  OfflineFileRow,
  OfflineFileSort,
  OfflineStorageSnapshot,
} from '../../library/offline/offline-storage-model';
import type { OfflineStorageService } from '../../library/offline/offline-storage-service';
import type { BulkAction } from '../../library/selection/bulk-action-model';
import { getSelectionCountLabel } from '../../library/selection/selection-copy';
import { SelectionBar } from '../../library/selection/selection-bar';
import { useLibraryFilesConfirmationFlow } from '../../library/selection/use-library-files-confirmation-flow';
import { usePinnedBulkActionBar } from '../../library/selection/use-pinned-bulk-action-bar';
import { useSelection } from '../../library/selection/use-selection';
import { OfflineFilesFooter } from './offline-files-footer';
import { PreparedCompositesGroup } from './prepared-composites-group';
import { PreparedListeningGroup } from './prepared-listening-group';
import { usePreparedListening } from '../../library/playback/listening-engine/use-prepared-listening';
import { usePreparedComposites } from '../../library/composite/prepared/use-prepared-composites';
import { useRecordingsStorage } from '../../library/recording/use-recordings-storage';
import { appTheme } from '../../utils/theme';
import {
  OFFLINE_FILES_COPY,
  OFFLINE_SORT_OPTIONS,
  getSummaryLines,
  getRemoveSelectionConfirmation,
} from './model';
import { offlineFilesNavigationStore } from './offline-files-navigation-store';
import { OfflineFileRowView } from './offline-file-row';
import { RecordingsGroup } from './recordings-group';
import { UnfinishedSaveGroup } from './unfinished-save-group';
import { useOfflineStorage } from './use-offline-storage';
import { usePersistentStorageStatus } from '../../library/storage/persistent-storage-instance';

const toSelectionEntry = (row: OfflineFileRow) => ({
  item: row,
  key: row.driveFileId,
});

/**
 * Every stored audio file with its size, split into the files the user kept
 * and the automatic cache, with removal of one file, a selection, the
 * automatic cache or everything (task 1.6). It reuses the library's shared
 * selection model and bars rather than a list design of its own.
 */
export const OfflineFilesScreen = () => {
  const [sort, setSort] = useState<OfflineFileSort>('recent');
  const storage = useOfflineStorage(sort);

  return (
    <OfflineFilesContent {...storage} onSortChange={setSort} sort={sort} />
  );
};

type OfflineFilesContentProps = {
  isLoading: boolean;
  onSortChange: (sort: OfflineFileSort) => void;
  /** Bytes held by files a save stopped part way. */
  partialBytes?: number;
  service: OfflineStorageService;
  snapshot: OfflineStorageSnapshot;
  sort: OfflineFileSort;
};

/** The view itself, given its data, so it renders without browser storage. */
export const OfflineFilesContent = ({
  isLoading,
  onSortChange,
  partialBytes = 0,
  service,
  snapshot,
  sort,
}: OfflineFilesContentProps) => {
  const screenRef = useRef<View>(null);
  const confirmationFlow = useLibraryFilesConfirmationFlow();
  const recordings = useRecordingsStorage();
  const persistentStorageStatus = usePersistentStorageStatus();
  const prepared = usePreparedComposites();
  const listening = usePreparedListening();
  const selection = useSelection<OfflineFileRow>();
  const { cancel, deselectMany, enter, selectMany, selectedKeys, toggle } =
    selection;
  // There is no separate select mode here: a row only ever selects, so the
  // list is always selectable and "selecting" means something is selected.
  const hasSelection = selection.selectedCount > 0;
  const allRows = useMemo(
    () => [...snapshot.kept, ...snapshot.automatic],
    [snapshot],
  );

  // Escape or the back button clears the selection first, then closes.
  useEscapeToDismiss(true, () => {
    if (hasSelection) {
      cancel();

      return;
    }

    offlineFilesNavigationStore.close();
  });
  useFocusOnMount(screenRef);

  const selectedRows = useMemo(
    () => allRows.filter((row) => selectedKeys.has(row.driveFileId)),
    [allRows, selectedKeys],
  );
  const removeSelected = useCallback(() => {
    confirmationFlow.requestConfirmation({
      content: getRemoveSelectionConfirmation(selectedRows),
      onConfirm: async () => {
        await service.removeMany(selectedRows.map((row) => row.driveFileId));
        cancel();
      },
    });
  }, [cancel, confirmationFlow, selectedRows, service]);
  const actions = useMemo<BulkAction[]>(
    () => [
      {
        icon: 'trash-can-outline',
        id: 'remove-offline',
        isDisabled: selectedRows.length === 0,
        label: OFFLINE_FILES_COPY.removeLabel,
        onPress: removeSelected,
        tone: 'destructive',
      },
    ],
    [removeSelected, selectedRows.length],
  );
  const overflowTitle = getSelectionCountLabel(selection.selectedCount);

  usePinnedBulkActionBar(
    useMemo(
      () => (hasSelection ? { actions, overflowTitle } : null),
      [actions, hasSelection, overflowTitle],
    ),
  );

  const isAllSelected =
    allRows.length > 0 &&
    allRows.every((row) => selectedKeys.has(row.driveFileId));
  const toggleSelectAll = () => {
    if (isAllSelected) {
      deselectMany(allRows.map((row) => row.driveFileId));

      return;
    }

    selectMany(
      allRows
        .filter((row) => !selectedKeys.has(row.driveFileId))
        .map(toSelectionEntry),
    );
  };

  const renderRows = (rows: readonly OfflineFileRow[]) =>
    rows.map((row) => (
      <OfflineFileRowView
        isSelected={selectedKeys.has(row.driveFileId)}
        key={row.driveFileId}
        onToggle={() => {
          // The first press starts the selection; later presses toggle.
          if (selection.isActive) {
            toggle(toSelectionEntry(row));
          } else {
            enter(toSelectionEntry(row));
          }
        }}
        row={row}
      />
    ));
  const isEmpty = allRows.length === 0;
  // Prepared audio is offline files too: with only that, the view still lists
  // it and offers `Clear all`.
  const hasNothing =
    isEmpty && prepared.summary.count === 0 && listening.summary.count === 0;

  return (
    <View
      accessibilityLabel={OFFLINE_FILES_COPY.title}
      accessible={false}
      ref={screenRef}
      style={styles.screen}
      tabIndex={-1}
    >
      <DestinationHeader
        title={OFFLINE_FILES_COPY.title}
        trailingAction={
          <View style={styles.actions}>
            <SurfaceIconButton
              accessibilityLabel={OFFLINE_FILES_COPY.closeLabel}
              icon="close"
              onPress={offlineFilesNavigationStore.close}
            />
          </View>
        }
      />
      {isEmpty ? null : (
        <SelectionBar
          selectAll={{
            isAllSelected,
            isDisabled: allRows.length === 0,
            onToggle: toggleSelectAll,
          }}
          selectedCount={selection.selectedCount}
        />
      )}
      <ScrollView
        contentContainerStyle={[styles.content, scrollGutterStyles.content]}
        style={[darkScrollbarStyle, scrollGutterStyles.scrollView]}
      >
        <View style={styles.summary}>
          {getSummaryLines(snapshot.summary, {
            isNotPersistent: persistentStorageStatus === 'denied',
            partialBytes,
          }).map((line) => (
            <Text key={line} style={styles.summaryLine}>
              {line}
            </Text>
          ))}
        </View>
        <UnfinishedSaveGroup />
        {isLoading ? null : hasNothing ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {OFFLINE_FILES_COPY.emptyTitle}
            </Text>
            <Text style={styles.emptyBody}>{OFFLINE_FILES_COPY.emptyBody}</Text>
          </View>
        ) : (
          <>
            {isEmpty ? null : (
              <SegmentedControl
                accessibilityLabel="Sort offline files"
                onSelect={onSortChange}
                options={OFFLINE_SORT_OPTIONS}
                selectedValue={sort}
              />
            )}
            {snapshot.kept.length > 0 ? (
              <View>
                <Text style={styles.sectionTitle}>
                  {OFFLINE_FILES_COPY.keptTitle}
                </Text>
                {renderRows(snapshot.kept)}
              </View>
            ) : null}
            {snapshot.automatic.length > 0 ? (
              <View>
                <Text style={styles.sectionTitle}>
                  {OFFLINE_FILES_COPY.automaticTitle}
                </Text>
                {renderRows(snapshot.automatic)}
              </View>
            ) : null}
            <OfflineFilesFooter
              allRows={allRows}
              automaticRows={snapshot.automatic}
              listening={listening}
              prepared={prepared}
              requestConfirmation={confirmationFlow.requestConfirmation}
              service={service}
            />
          </>
        )}
        <PreparedCompositesGroup summary={prepared.summary} />
        <PreparedListeningGroup summary={listening.summary} />
        <RecordingsGroup
          onDelete={recordings.deleteRecording}
          requestConfirmation={confirmationFlow.requestConfirmation}
          summary={recordings.summary}
        />
        <FloatingVideoSpacer />
      </ScrollView>
      {confirmationFlow.confirmationDialog}
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  content: {
    gap: appTheme.space.lg,
    paddingBottom: appTheme.space.xl,
  },
  empty: {
    gap: appTheme.space.xs,
  },
  emptyBody: {
    color: appTheme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyTitle: {
    color: appTheme.colors.text,
    fontSize: 17,
    fontWeight: appTheme.fontWeight.medium,
  },
  screen: {
    backgroundColor: appTheme.colors.bg,
    flex: 1,
    paddingHorizontal: appTheme.space.screenInset,
  },
  sectionTitle: {
    ...appTheme.type.kicker,
    color: appTheme.colors.textMuted,
    paddingBottom: appTheme.space.xs,
  },
  summary: {
    gap: 2,
  },
  summaryLine: {
    color: appTheme.colors.text,
    fontSize: 14,
  },
});
