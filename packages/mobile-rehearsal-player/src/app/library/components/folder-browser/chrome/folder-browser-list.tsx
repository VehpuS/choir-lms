import type { ReactNode } from 'react';
import { Fragment } from 'react';
import { View } from 'react-native';

import type { AppIconName } from '../../../../components/app-icon';
import { ExplorerListSurface } from '../../explorer/index';
import { getFolderBrowserEmptyMessage } from '../model/listing-copy';
import { FOLDER_BROWSER_EMPTY_SEARCH_MESSAGE } from '../model/search-copy';
import type { FolderBrowserListingMode } from '../model/types';
import type { FolderBrowserState } from '../use-folder-browser';
import {
  FolderBrowserFolderRow,
  FolderBrowserItemRow,
  type FolderBrowserFolderEntry,
  type FolderBrowserFolderRowState,
  type FolderBrowserItemEntry,
} from './folder-browser-rows';
import {
  FolderBrowserFailureCard,
  FolderBrowserLoading,
  FolderBrowserMessage,
  FolderBrowserPageFooter,
} from './listing-states';

const DEFAULT_ITEM_ICON: AppIconName = 'file-outline';

export type FolderBrowserListProps<Item> = {
  browser: FolderBrowserState<Item>;
  /** The empty-folder line; each mode has a default. */
  emptyMessage?: string;
  /** A picker's verdict on a folder row (dimmed with a reason). */
  getFolderRowState?: (
    entry: FolderBrowserFolderEntry<Item>,
  ) => FolderBrowserFolderRowState;
  itemIcon?: AppIconName;
  mode: FolderBrowserListingMode<Item>;
  onPressItem?: (entry: FolderBrowserItemEntry<Item>) => void;
  /** Without it, `Reconnect Drive` falls back to `Try again`. */
  onReconnect?: () => void;
  /** A surface's own item row (Files, Add); the default row otherwise. */
  renderItemRow?: (
    entry: FolderBrowserItemEntry<Item>,
    defaultRow: ReactNode,
  ) => ReactNode;
};

/** The rows of the folder or search shown, or its loading, failed or empty state. */
export const FolderBrowserList = <Item,>({
  browser,
  emptyMessage,
  getFolderRowState,
  itemIcon = DEFAULT_ITEM_ICON,
  mode,
  onPressItem,
  onReconnect,
  renderItemRow,
}: FolderBrowserListProps<Item>) => {
  const { listing } = browser;

  switch (listing.kind) {
    case 'loading':
      return <FolderBrowserLoading />;
    case 'failed':
      return (
        <FolderBrowserFailureCard
          onReconnect={onReconnect}
          onRetry={browser.retry}
          reason={listing.reason}
        />
      );
    case 'empty':
      return (
        <FolderBrowserMessage
          text={
            browser.isSearching
              ? FOLDER_BROWSER_EMPTY_SEARCH_MESSAGE
              : (emptyMessage ?? getFolderBrowserEmptyMessage(mode.kind))
          }
        />
      );
    case 'entries':
      return (
        <View>
          <ExplorerListSurface>
            {listing.rows.map(({ entry, isDisabled }) => {
              if (entry.kind === 'folder') {
                return (
                  <FolderBrowserFolderRow
                    entry={entry}
                    key={`folder:${entry.id}`}
                    onOpen={(folder) => void browser.openFolder(folder)}
                    state={getFolderRowState?.(entry)}
                  />
                );
              }

              const defaultRow = (
                <FolderBrowserItemRow
                  entry={entry}
                  icon={itemIcon}
                  isDisabled={isDisabled}
                  onPress={onPressItem}
                />
              );

              return (
                <Fragment key={`item:${entry.id}`}>
                  {renderItemRow
                    ? renderItemRow(entry, defaultRow)
                    : defaultRow}
                </Fragment>
              );
            })}
          </ExplorerListSurface>
          <FolderBrowserPageFooter
            onLoadMore={browser.loadMore}
            pageStatus={listing.pageStatus}
          />
        </View>
      );
  }
};
