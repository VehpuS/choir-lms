import { StyleSheet, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import {
  FolderBrowserHeader,
  type FolderBrowserHeaderProps,
} from './chrome/folder-browser-header';
import {
  FolderBrowserList,
  type FolderBrowserListProps,
} from './chrome/folder-browser-list';

export type FolderBrowserProps<Item> = FolderBrowserHeaderProps<Item> &
  Omit<FolderBrowserListProps<Item>, 'browser'>;

/**
 * One folder browser for the library and Drive (design Decisions 1–3): the
 * chrome above, then the rows of the folder or search. Inline, it grows with
 * the screen's scroll; `FolderPickerSheet` pins the chrome and scrolls the
 * rows instead. State comes from `useFolderBrowser`, held by the caller.
 */
export const FolderBrowser = <Item,>(props: FolderBrowserProps<Item>) => {
  const { children, ...rest } = props;

  return (
    <View style={styles.stack}>
      <FolderBrowserHeader {...rest}>{children}</FolderBrowserHeader>
      <FolderBrowserList {...rest} />
    </View>
  );
};

const styles = StyleSheet.create({
  stack: {
    gap: appTheme.space.md,
  },
});

export { FolderBrowserHeader } from './chrome/folder-browser-header';
export { FolderBrowserList } from './chrome/folder-browser-list';
export type {
  FolderBrowserFolderEntry,
  FolderBrowserItemEntry,
} from './chrome/folder-browser-rows';
export { useFolderBrowser } from './use-folder-browser';
export type { FolderBrowserState } from './use-folder-browser';
export { FolderPickerSheet } from './folder-picker-sheet';
export type { FolderPickerSheetProps } from './folder-picker-sheet';
export { FolderPickerPanel } from './picker/folder-picker-panel';
export { FolderItemPickerSheet } from './item-picker-sheet';
export type { FolderItemPickerSheetProps } from './item-picker-sheet';
export { FolderItemPickerPanel } from './picker/item-picker-panel';
export { EmbeddedFolderPicker } from './picker/embedded-folder-picker';
export type { EmbeddedFolderPickerSelection } from './picker/embedded-folder-picker';
export { useRecentDestinations } from './picker/use-recent-destinations';
