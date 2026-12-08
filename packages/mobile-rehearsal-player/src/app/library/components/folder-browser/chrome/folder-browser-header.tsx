import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { SurfaceIconButton } from '../../../../components/surface-icon-button';
import { appTheme } from '../../../../utils/theme';
import { useRecentSearchHistory } from '../../../search/hooks/use-recent-search-history';
import type { SearchHistoryStorage } from '../../../search/utils/search-history-storage';
import { RecentSearchSuggestions } from '../../../search/components/recent-search-suggestions';
import {
  ExplorerBreadcrumbBar,
  ExplorerNavigationBar,
} from '../../explorer/index';
import { resolveFolderBrowserHeaderLayout } from '../model/header-layout';
import { getFolderBrowserNavigationCopy } from '../model/navigation';
import {
  describeFolderBrowserResultsLine,
  FOLDER_BROWSER_INCOMPLETE_SEARCH_MESSAGE,
} from '../model/search-copy';
import type { FolderBrowserSource } from '../model/types';
import type { FolderBrowserState } from '../use-folder-browser';
import { FolderBrowserRootSwitcher } from './root-switcher';
import { FolderBrowserSearchBar } from './search-bar';

const DEFAULT_SEARCH_HISTORY_KEY = 'choirlms.folder-browser.search-history';

export type FolderBrowserHeaderProps<Item> = {
  browser: FolderBrowserState<Item>;
  /** Under the breadcrumb and search, always shown (a hidden-types note). */
  children?: ReactNode;
  /** Under the breadcrumb, folded away with search on a short window (recent chips). */
  extras?: ReactNode;
  /** The navigation eyebrow at a root (`Library`, `Google Drive`). */
  rootEyebrow: string;
  /** How everywhere reads after `Search` (`all of Drive`, `the whole library`). */
  searchEverywhereLabel: string;
  /** Where this surface's recent search terms are kept. */
  searchHistoryKey?: string;
  /** Device storage by default; specs pass an in-memory store. */
  searchHistoryStorage?: SearchHistoryStorage;
  source: FolderBrowserSource<Item>;
  /** A compact control at the end of the navigation bar (`Select`). */
  trailingAction?: ReactNode;
};

/**
 * Everything above the rows: root switcher, back and title, the breadcrumb
 * (a `Folder path` landmark, shown once below a root), search with its scope
 * and recent terms, and the line saying what a search covered.
 */
export const FolderBrowserHeader = <Item,>({
  browser,
  children,
  extras,
  rootEyebrow,
  searchEverywhereLabel,
  searchHistoryKey = DEFAULT_SEARCH_HISTORY_KEY,
  searchHistoryStorage,
  source,
  trailingAction,
}: FolderBrowserHeaderProps<Item>) => {
  const [draftQuery, setDraftQuery] = useState(browser.query);
  const [isFocused, setIsFocused] = useState(false);
  // A press on a recent term blurs the field first; this keeps the terms up.
  const isPressingTerm = useRef(false);
  const { recentSearchTerms, recordSearchTerm } = useRecentSearchHistory({
    storage: searchHistoryStorage,
    storageKey: searchHistoryKey,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const { location, navigation } = browser;
  const layout = resolveFolderBrowserHeaderLayout({
    canSearch: source.search !== undefined,
    isExpanded,
    isSearching: browser.isSearching,
    windowHeight,
  });
  const copy = getFolderBrowserNavigationCopy(navigation, rootEyebrow);
  const searchCopy = {
    everywhereLabel: searchEverywhereLabel,
    folderName: browser.canGoBack ? location.name : undefined,
  };

  // Moving to another folder clears the search, so the field follows.
  useEffect(() => {
    setDraftQuery(browser.query);
  }, [browser.query]);

  const submit = (text: string) => {
    const query = text.trim();

    setDraftQuery(query);
    browser.setQuery(query);

    if (query) {
      recordSearchTerm(query);
    }
  };

  return (
    <View style={styles.stack}>
      <FolderBrowserRootSwitcher
        isActive={!(browser.isSearching && browser.scope === 'everywhere')}
        onSwitchRoot={browser.switchRoot}
        roots={source.roots}
        selectedRootId={location.rootId}
      />
      <ExplorerNavigationBar
        canGoBack={browser.canGoBack}
        eyebrow={copy.eyebrow}
        onGoBack={browser.goBack}
        title={copy.title}
        trailingAction={
          layout.showToggle ? (
            <View style={styles.trailing}>
              {trailingAction}
              <SurfaceIconButton
                accessibilityLabel="Search"
                expanded={layout.showSearch || layout.showExtras}
                icon="magnify"
                onPress={() => setIsExpanded((current) => !current)}
              />
            </View>
          ) : (
            trailingAction
          )
        }
      />
      {browser.canGoBack ? (
        <View aria-label="Folder path" role="navigation">
          <ExplorerBreadcrumbBar items={browser.breadcrumbs} />
        </View>
      ) : null}
      {layout.showSearch ? (
        <FolderBrowserSearchBar
          copy={searchCopy}
          draftQuery={draftQuery}
          onBlur={() => setIsFocused(isPressingTerm.current)}
          onChangeDraft={(text) => {
            setDraftQuery(text);

            if (!text.trim()) {
              browser.setQuery('');
            }
          }}
          onChooseScope={browser.setScope}
          onFocus={() => setIsFocused(true)}
          onSubmit={submit}
          scope={browser.scope}
        />
      ) : null}
      {layout.showSearch && isFocused && !draftQuery.trim() ? (
        <RecentSearchSuggestions
          onSelectRecentSearchTerm={(term) => {
            isPressingTerm.current = false;
            setIsFocused(false);
            submit(term);
          }}
          onSelectRecentSearchTermPressIn={() => {
            isPressingTerm.current = true;
          }}
          recentSearchTerms={recentSearchTerms}
        />
      ) : null}
      {browser.isSearching ? (
        <Text accessibilityLiveRegion="polite" style={styles.resultsLine}>
          {describeFolderBrowserResultsLine(
            browser.query,
            browser.scope,
            searchCopy,
          )}
        </Text>
      ) : null}
      {browser.isSearchIncomplete ? (
        <Text style={styles.resultsLine}>
          {FOLDER_BROWSER_INCOMPLETE_SEARCH_MESSAGE}
        </Text>
      ) : null}
      {layout.showExtras ? extras : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  resultsLine: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
  stack: {
    gap: appTheme.space.sm,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.xs,
  },
});
