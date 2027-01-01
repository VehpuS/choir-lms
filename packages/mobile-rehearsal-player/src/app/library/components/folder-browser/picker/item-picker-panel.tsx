import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AppIconName } from '../../../../components/app-icon';
import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { appTheme } from '../../../../utils/theme';
import type { SearchHistoryStorage } from '../../../search/utils/search-history-storage';
import { FolderBrowserHeader } from '../chrome/folder-browser-header';
import { FolderBrowserList } from '../chrome/folder-browser-list';
import type { FolderBrowserLocation } from '../model/navigation';
import type { FolderBrowserSource } from '../model/types';
import { useFolderBrowser } from '../use-folder-browser';
import { FolderPickerFooter } from './folder-picker-footer';

export type FolderItemPickerRefusal = { reason: string };

/** Whether a listed item can be picked; a refusal says why (`Already added`). */
export type FolderItemPickerAccept<Item> = (
  item: Item,
) => true | FolderItemPickerRefusal;

export type FolderItemPickerPanelProps<Item> = {
  accept?: FolderItemPickerAccept<Item>;
  /** The empty-folder line, naming what is looked for (`No sheet music…`). */
  emptyMessage?: string;
  /** Says which items are hidden (`Only PDF, MusicXML, … files are shown.`). */
  hiddenItemsNote?: string;
  initialPath?: readonly FolderBrowserLocation[];
  /** Which items are listed at all; the rest are hidden, and the note says so. */
  isListed: (item: Item) => boolean;
  itemIcon?: AppIconName;
  onCancel: () => void;
  /** A pick that could not be used resolves to why, shown like a refusal. */
  onPick: (item: Item) => void | Promise<FolderItemPickerRefusal | undefined>;
  onReconnect?: () => void;
  rootEyebrow: string;
  searchEverywhereLabel: string;
  searchHistoryKey?: string;
  searchHistoryStorage?: SearchHistoryStorage;
  source: FolderBrowserSource<Item>;
};

/**
 * A `pick-item` browser (design Decision 3): folders open, a listed item is
 * picked with one tap unless refused, and only `Cancel` sits in the footer.
 */
export const FolderItemPickerPanel = <Item,>({
  accept,
  emptyMessage,
  hiddenItemsNote,
  initialPath,
  isListed,
  itemIcon,
  onCancel,
  onPick,
  onReconnect,
  rootEyebrow,
  searchEverywhereLabel,
  searchHistoryKey,
  searchHistoryStorage,
  source,
}: FolderItemPickerPanelProps<Item>) => {
  const mode = { isListed, kind: 'pick-item' } as const;
  const browser = useFolderBrowser({ initialPath, mode, source });
  const [refusal, setRefusal] = useState<string | null>(null);
  const { location } = browser;

  // A refusal is about a row in this folder; it goes when the folder does.
  useEffect(() => {
    setRefusal(null);
  }, [location.id, location.rootId, browser.query]);

  const pick = async (item: Item) => {
    setRefusal(null);
    const failure = await onPick(item);

    if (failure) {
      setRefusal(failure.reason);
    }
  };

  return (
    <View style={styles.panel}>
      <FolderBrowserHeader
        browser={browser}
        rootEyebrow={rootEyebrow}
        searchEverywhereLabel={searchEverywhereLabel}
        searchHistoryKey={searchHistoryKey}
        searchHistoryStorage={searchHistoryStorage}
        source={source}
      >
        {hiddenItemsNote ? (
          <Text style={styles.note}>{hiddenItemsNote}</Text>
        ) : null}
      </FolderBrowserHeader>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, styles.list]}
      >
        <FolderBrowserList
          browser={browser}
          emptyMessage={emptyMessage}
          itemIcon={itemIcon}
          mode={mode}
          onPressItem={({ item }) => {
            const verdict = accept?.(item) ?? true;

            if (verdict === true) {
              void pick(item);
              return;
            }

            setRefusal(verdict.reason);
          }}
          onReconnect={onReconnect}
        />
      </ScrollView>
      {refusal ? (
        <Text accessibilityLiveRegion="polite" style={styles.refusal}>
          {refusal}
        </Text>
      ) : null}
      <FolderPickerFooter onCancel={onCancel} />
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
    minHeight: 0,
  },
  note: {
    ...appTheme.type.rowMeta,
  },
  panel: {
    flex: 1,
    gap: appTheme.space.md,
    minHeight: 0,
  },
  refusal: {
    ...appTheme.type.body,
    color: appTheme.colors.warning,
  },
});
