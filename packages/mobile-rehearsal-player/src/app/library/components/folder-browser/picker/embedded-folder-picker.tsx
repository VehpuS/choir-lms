import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { appTheme } from '../../../../utils/theme';
import type { SearchHistoryStorage } from '../../../search/utils/search-history-storage';
import { FolderBrowserHeader } from '../chrome/folder-browser-header';
import { FolderBrowserList } from '../chrome/folder-browser-list';
import { FolderBrowserLoading } from '../chrome/listing-states';
import {
  allowEveryDestination,
  resolveFolderPickerRow,
  type FolderBrowserDestinationRule,
} from '../model/destination-rules';
import type { FolderBrowserLocation } from '../model/navigation';
import type {
  RecentDestinationPurpose,
  RecentDestinationsStorage,
} from '../model/recent-destinations-store';
import type { FolderBrowserSource } from '../model/types';
import { useFolderBrowser } from '../use-folder-browser';
import { RecentDestinationChips } from './recent-destination-chips';
import { useRecentDestinations } from './use-recent-destinations';

/** The folder shown, which is the one chosen, and whether it can be. */
export type EmbeddedFolderPickerSelection = {
  path: readonly FolderBrowserLocation[];
  /** Why the shown folder cannot be chosen; the screen disables its action. */
  refusal?: string;
};

export type EmbeddedFolderPickerProps<Item> = {
  folderExists?: (folderId: string) => boolean;
  initialPath?: readonly FolderBrowserLocation[];
  /** The list's fixed height; the chrome sits above it. */
  listHeight?: number;
  /** Called with the folder shown on open and after every move. */
  onSelectionChange: (selection: EmbeddedFolderPickerSelection) => void;
  recentPurpose?: RecentDestinationPurpose;
  recentStorage?: RecentDestinationsStorage;
  rootEyebrow: string;
  rule?: FolderBrowserDestinationRule;
  searchEverywhereLabel: string;
  searchHistoryKey?: string;
  searchHistoryStorage?: SearchHistoryStorage;
  source: FolderBrowserSource<Item>;
};

const DEFAULT_LIST_HEIGHT = 320;

/**
 * A folder picker inside a screen section (design Decision 4, import review):
 * the chrome, then a fixed-height list. It has no footer: the folder shown is
 * the choice, reported to the screen, whose own pinned action commits it.
 * The screen records the recent destination when it commits.
 */
export const EmbeddedFolderPicker = <Item,>(
  props: EmbeddedFolderPickerProps<Item>,
) => {
  const recents = useRecentDestinations({
    folderExists: props.folderExists,
    purpose: props.recentPurpose,
    storage: props.recentStorage,
  });
  const listHeight = props.listHeight ?? DEFAULT_LIST_HEIGHT;

  if (!recents.isLoaded) {
    return (
      <View style={{ height: listHeight }}>
        <FolderBrowserLoading />
      </View>
    );
  }

  return (
    <LoadedEmbeddedFolderPicker
      {...props}
      destinations={recents.destinations}
      initialPath={props.initialPath ?? recents.destinations[0]?.path}
      listHeight={listHeight}
    />
  );
};

const PICK_FOLDER = { kind: 'pick-folder' } as const;

const LoadedEmbeddedFolderPicker = <Item,>({
  destinations,
  initialPath,
  listHeight,
  onSelectionChange,
  rootEyebrow,
  rule = allowEveryDestination,
  searchEverywhereLabel,
  searchHistoryKey,
  searchHistoryStorage,
  source,
}: EmbeddedFolderPickerProps<Item> & {
  destinations: ReturnType<typeof useRecentDestinations>['destinations'];
  listHeight: number;
}) => {
  const browser = useFolderBrowser({ initialPath, mode: PICK_FOLDER, source });
  const { location, navigation } = browser;
  const report = useRef(onSelectionChange);
  report.current = onSelectionChange;
  const verdict = rule(location);
  const refusal = verdict === true ? undefined : verdict.reason;

  useEffect(() => {
    report.current({ path: navigation.stack, refusal });
  }, [navigation.stack, refusal]);

  return (
    <View style={styles.stack}>
      <FolderBrowserHeader
        browser={browser}
        extras={
          <RecentDestinationChips
            currentFolderId={location.id}
            destinations={destinations}
            onOpen={browser.openAt}
          />
        }
        rootEyebrow={rootEyebrow}
        searchEverywhereLabel={searchEverywhereLabel}
        searchHistoryKey={searchHistoryKey}
        searchHistoryStorage={searchHistoryStorage}
        source={source}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        style={[darkScrollbarStyle, { height: listHeight }]}
      >
        <FolderBrowserList
          browser={browser}
          getFolderRowState={(entry) =>
            resolveFolderPickerRow(entry, location, rule)
          }
          mode={PICK_FOLDER}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  stack: {
    gap: appTheme.space.md,
  },
});
