import { ScrollView, StyleSheet, View } from 'react-native';

import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { appTheme } from '../../../../utils/theme';
import { FolderBrowserHeader } from '../chrome/folder-browser-header';
import { FolderBrowserList } from '../chrome/folder-browser-list';
import { FolderBrowserLoading } from '../chrome/listing-states';
import {
  resolveFolderPickerCommit,
  resolveFolderPickerRow,
  type FolderBrowserDestinationRule,
  type FolderPickerVerb,
} from '../model/destination-rules';
import { isFolderPickerBusy } from '../model/folder-picker-flow';
import { getFolderBrowserEmptyMessage } from '../model/listing-copy';
import type { FolderBrowserLocation } from '../model/navigation';
import type {
  RecentDestinationPurpose,
  RecentDestinationsStorage,
} from '../model/recent-destinations-store';
import type { FolderBrowserSource } from '../model/types';
import type { SearchHistoryStorage } from '../../../search/utils/search-history-storage';
import { useFolderBrowser } from '../use-folder-browser';
import {
  FolderPickerConflictCard,
  FolderPickerNewFolderCard,
} from './folder-picker-cards';
import { FolderPickerFooter } from './folder-picker-footer';
import { RecentDestinationChips } from './recent-destination-chips';
import {
  useFolderPickerActions,
  type FolderPickerChoose,
} from './use-folder-picker-actions';
import { useRecentDestinations } from './use-recent-destinations';

export type FolderPickerPanelProps<Item> = {
  /** Offer `New folder` when the source can make one (default true). */
  canCreateFolder?: boolean;
  /** Answers whether a remembered folder still exists (the library tree). */
  folderExists?: (folderId: string) => boolean;
  /** Where to open; the last recent destination, then the first root, when absent. */
  initialPath?: readonly FolderBrowserLocation[];
  /** What choosing does in the folder shown, over the actions (the footer's `note`). */
  footerNote?: string | ((folder: FolderBrowserLocation) => string);
  onCancel: () => void;
  /** Commits the folder shown; a conflict comes back as an issue. */
  onChoose: FolderPickerChoose;
  /** Called after a successful choose; the sheet closes here. */
  onChosen?: (path: readonly FolderBrowserLocation[]) => void;
  onReconnect?: () => void;
  /** Where the selection already is, for `(current folder)`. */
  originFolderId?: string | null;
  /** Recent destinations to offer and record; none without it. */
  recentPurpose?: RecentDestinationPurpose;
  recentStorage?: RecentDestinationsStorage;
  rootEyebrow: string;
  rule?: FolderBrowserDestinationRule;
  searchEverywhereLabel: string;
  /** Where this picker's recent search terms are kept. */
  searchHistoryKey?: string;
  searchHistoryStorage?: SearchHistoryStorage;
  /** Items show dimmed for context, or not at all (default). */
  showItems?: 'dimmed' | 'hidden';
  source: FolderBrowserSource<Item>;
  verb: FolderPickerVerb;
};

/**
 * A `pick-folder` browser with its footer: chrome and cards at the top, the
 * rows scrolling in the middle, the actions pinned at the bottom. Fills its
 * container, so a fixed-height sheet keeps the footer in one place.
 */
export const FolderPickerPanel = <Item,>(
  props: FolderPickerPanelProps<Item>,
) => {
  const recents = useRecentDestinations({
    folderExists: props.folderExists,
    purpose: props.recentPurpose,
    storage: props.recentStorage,
  });

  if (!recents.isLoaded) {
    return (
      <View style={styles.panel}>
        <View style={styles.list}>
          <FolderBrowserLoading />
        </View>
        <FolderPickerFooter onCancel={props.onCancel} />
      </View>
    );
  }

  return (
    <LoadedFolderPickerPanel
      {...props}
      initialPath={props.initialPath ?? recents.destinations[0]?.path}
      recents={recents}
    />
  );
};

const LoadedFolderPickerPanel = <Item,>({
  canCreateFolder = true,
  footerNote,
  initialPath,
  onCancel,
  onChoose,
  onChosen,
  onReconnect,
  originFolderId,
  recents,
  rootEyebrow,
  rule,
  searchEverywhereLabel,
  searchHistoryKey,
  searchHistoryStorage,
  showItems = 'hidden',
  source,
  verb,
}: FolderPickerPanelProps<Item> & {
  recents: ReturnType<typeof useRecentDestinations>;
}) => {
  const mode = { kind: 'pick-folder', showItems } as const;
  const browser = useFolderBrowser({ initialPath, mode, source });
  const actions = useFolderPickerActions({
    browser,
    onChoose,
    onChosen: (path) => {
      void recents.remember(path);
      onChosen?.(path);
    },
    source,
  });
  const { flow } = actions;
  const isBusy = isFolderPickerBusy(flow);
  const { location } = browser;
  const canCreate = canCreateFolder && actions.canCreate;
  const commit = resolveFolderPickerCommit({
    isBusy,
    location,
    originFolderId,
    rule,
    verb,
  });

  return (
    <View style={styles.panel}>
      <FolderBrowserHeader
        browser={browser}
        rootEyebrow={rootEyebrow}
        searchEverywhereLabel={searchEverywhereLabel}
        searchHistoryKey={searchHistoryKey}
        searchHistoryStorage={searchHistoryStorage}
        extras={
          <RecentDestinationChips
            currentFolderId={location.id}
            destinations={recents.destinations}
            onOpen={browser.openAt}
          />
        }
        source={source}
      />
      <ScrollView
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, styles.list]}
      >
        <FolderBrowserList
          browser={browser}
          emptyMessage={getFolderBrowserEmptyMessage('pick-folder', {
            canCreateFolder: canCreate,
            // Only suggest the commit where it is allowed.
            verb: commit.reason ? undefined : verb,
          })}
          getFolderRowState={(entry) =>
            resolveFolderPickerRow(entry, location, rule)
          }
          mode={mode}
          onReconnect={onReconnect}
        />
      </ScrollView>
      {flow.kind === 'issue' ? (
        <FolderPickerConflictCard
          isBusy={isBusy}
          issue={flow.issue}
          onDismiss={actions.dismiss}
          onRecover={actions.recover}
          recovery={flow.recovery}
        />
      ) : null}
      {flow.kind === 'naming' || flow.kind === 'creating' ? (
        <FolderPickerNewFolderCard
          folderName={location.name}
          isCreating={flow.kind === 'creating'}
          issue={flow.kind === 'naming' ? flow.issue : undefined}
          name={flow.name}
          onCancel={actions.dismiss}
          onChangeName={actions.setName}
          onCreate={(name) => void actions.createFolder(name)}
        />
      ) : null}
      <FolderPickerFooter
        commit={commit}
        isBusy={isBusy}
        note={
          typeof footerNote === 'function' ? footerNote(location) : footerNote
        }
        onCancel={onCancel}
        onCommit={() => void actions.choose()}
        onNewFolder={
          canCreate && flow.kind !== 'naming'
            ? actions.startNewFolder
            : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    paddingBottom: appTheme.space.sm,
  },
  panel: {
    flex: 1,
    gap: appTheme.space.md,
    minHeight: 0,
  },
});
