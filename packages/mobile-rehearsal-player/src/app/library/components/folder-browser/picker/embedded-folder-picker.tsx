import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import type { SearchHistoryStorage } from '../../../search/utils/search-history-storage';
import { FolderBrowserHeader } from '../chrome/folder-browser-header';
import { FolderBrowserList } from '../chrome/folder-browser-list';
import { FolderBrowserLoading } from '../chrome/listing-states';
import {
  allowEveryDestination,
  resolveFolderPickerRow,
  type FolderBrowserDestinationRule,
  type FolderPickerVerb,
} from '../model/destination-rules';
import {
  folderPickerFlowReducer,
  INITIAL_FOLDER_PICKER_FLOW,
  isFolderPickerBusy,
} from '../model/folder-picker-flow';
import { getFolderBrowserEmptyMessage } from '../model/listing-copy';
import type { FolderBrowserLocation } from '../model/navigation';
import type {
  RecentDestinationPurpose,
  RecentDestinationsStorage,
} from '../model/recent-destinations-store';
import type { FolderBrowserSource } from '../model/types';
import { useFolderBrowser } from '../use-folder-browser';
import { FolderPickerNewFolderCard } from './folder-picker-cards';
import { RecentDestinationChips } from './recent-destination-chips';
import { useNewFolderActions } from './use-new-folder-actions';
import { useRecentDestinations } from './use-recent-destinations';

/** The folder shown, which is the one chosen, and whether it can be. */
export type EmbeddedFolderPickerSelection = {
  /** A folder is being made; the screen's action waits for it. */
  isBusy: boolean;
  path: readonly FolderBrowserLocation[];
  /** Why the shown folder cannot be chosen; the screen disables its action. */
  refusal?: string;
};

export type EmbeddedFolderPickerProps<Item> = {
  /** Between the rows and `New folder` (the import summary bar). */
  accessory?: ReactNode;
  /** Shown in place of the chrome and rows; the folder shown is kept. */
  cover?: ReactNode;
  folderExists?: (folderId: string) => boolean;
  initialPath?: readonly FolderBrowserLocation[];
  /**
   * The naming card scrolls with the rows instead of sitting under them, for
   * a layout too short to hold both.
   */
  isNamingInline?: boolean;
  /** `New folder` was pressed; the screen takes its cover away. */
  onNewFolder?: () => void;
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
  /** The screen's own action, named in an empty folder. */
  verb: FolderPickerVerb;
};

/**
 * A folder picker that is part of a screen (design Decision 4, import
 * review): the chrome, the rows scrolling in the space left, and `New folder`
 * under them as in every picker. It fills its container and has no commit of
 * its own: the folder shown is the choice, reported to the screen, whose
 * pinned action commits it and records the recent destination.
 */
export const EmbeddedFolderPicker = <Item,>(
  props: EmbeddedFolderPickerProps<Item>,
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
          {props.cover ?? <FolderBrowserLoading />}
        </View>
        {props.accessory}
      </View>
    );
  }

  return (
    <LoadedEmbeddedFolderPicker
      {...props}
      destinations={recents.destinations}
      initialPath={props.initialPath ?? recents.destinations[0]?.path}
    />
  );
};

const PICK_FOLDER = { kind: 'pick-folder' } as const;

const LoadedEmbeddedFolderPicker = <Item,>({
  accessory,
  cover,
  destinations,
  initialPath,
  isNamingInline = false,
  onNewFolder,
  onSelectionChange,
  rootEyebrow,
  rule = allowEveryDestination,
  searchEverywhereLabel,
  searchHistoryKey,
  searchHistoryStorage,
  source,
  verb,
}: EmbeddedFolderPickerProps<Item> & {
  destinations: ReturnType<typeof useRecentDestinations>['destinations'];
}) => {
  const browser = useFolderBrowser({ initialPath, mode: PICK_FOLDER, source });
  const [flow, dispatch] = useReducer(
    folderPickerFlowReducer,
    INITIAL_FOLDER_PICKER_FLOW,
  );
  const newFolder = useNewFolderActions({ browser, dispatch, source });
  const { location, navigation } = browser;
  const report = useRef(onSelectionChange);
  report.current = onSelectionChange;
  const verdict = rule(location);
  const refusal = verdict === true ? undefined : verdict.reason;
  const isBusy = isFolderPickerBusy(flow);

  useEffect(() => {
    report.current({ isBusy, path: navigation.stack, refusal });
  }, [isBusy, navigation.stack, refusal]);

  const namingCard =
    flow.kind === 'naming' || flow.kind === 'creating' ? (
      <FolderPickerNewFolderCard
        folderName={location.name}
        isCreating={flow.kind === 'creating'}
        issue={flow.kind === 'naming' ? flow.issue : undefined}
        name={flow.name}
        onCancel={newFolder.dismiss}
        onChangeName={newFolder.setName}
        onCreate={(name) => void newFolder.createFolder(name)}
      />
    ) : null;

  return (
    <View style={styles.panel}>
      {cover ? (
        <View style={styles.list}>{cover}</View>
      ) : (
        <>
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
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            style={[darkScrollbarStyle, styles.list]}
          >
            {isNamingInline ? namingCard : null}
            <FolderBrowserList
              browser={browser}
              emptyMessage={getFolderBrowserEmptyMessage('pick-folder', {
                canCreateFolder: newFolder.canCreate,
                // Only suggest the action where it is allowed.
                verb: refusal ? undefined : verb,
              })}
              getFolderRowState={(entry) =>
                resolveFolderPickerRow(entry, location, rule)
              }
              mode={PICK_FOLDER}
            />
          </ScrollView>
        </>
      )}
      {isNamingInline ? null : namingCard}
      {accessory}
      {newFolder.canCreate && !namingCard ? (
        <OutlinedActionButton
          icon="folder-plus-outline"
          label="New folder"
          onPress={() => {
            onNewFolder?.();
            newFolder.startNewFolder();
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    gap: appTheme.space.sm,
    paddingBottom: appTheme.space.sm,
  },
  panel: {
    flex: 1,
    gap: appTheme.space.md,
    minHeight: 0,
  },
});
