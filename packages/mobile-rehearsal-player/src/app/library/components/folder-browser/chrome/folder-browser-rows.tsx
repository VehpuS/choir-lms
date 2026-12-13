import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AppIcon, type AppIconName } from '../../../../components/app-icon';
import { RowMetaLine } from '../../../../components/row-meta-line';
import { appTheme } from '../../../../utils/theme';
import { ExplorerListRow } from '../../explorer/index';
import type { FolderBrowserEntry } from '../model/types';

const LEADING_GLYPH_SIZE = 22;
const CHEVRON_SIZE = 16;
const META_SEPARATOR = ' · ';

export type FolderBrowserFolderEntry<Item> = Extract<
  FolderBrowserEntry<Item>,
  { kind: 'folder' }
>;
export type FolderBrowserItemEntry<Item> = Extract<
  FolderBrowserEntry<Item>,
  { kind: 'item' }
>;

/** How a folder row reads in a picker: dimmed, with why, when nothing inside can be chosen. */
export type FolderBrowserFolderRowState = {
  isDimmed: boolean;
  reason?: string;
};

const metaLine = (labels: readonly (string | undefined)[]): ReactNode => {
  const text = labels.filter(Boolean).join(META_SEPARATOR);

  return text ? <RowMetaLine text={text} /> : null;
};

type FolderBrowserFolderRowProps<Item> = {
  entry: FolderBrowserFolderEntry<Item>;
  onOpen: (entry: FolderBrowserFolderEntry<Item>) => void;
  state?: FolderBrowserFolderRowState;
};

/** A folder: glyph, name, meta (search path or refusal), chevron. Always opens. */
export const FolderBrowserFolderRow = <Item,>({
  entry,
  onOpen,
  state,
}: FolderBrowserFolderRowProps<Item>) => (
  <ExplorerListRow
    accessibilityLabel={`Open folder ${entry.name}`}
    dimmed={state?.isDimmed}
    leadingIcon={
      <AppIcon
        color={appTheme.colors.icon}
        name="folder-outline"
        size={LEADING_GLYPH_SIZE}
      />
    }
    metadata={metaLine([...(entry.meta ?? []), state?.reason])}
    onPress={() => onOpen(entry)}
    title={
      <Text numberOfLines={1} style={styles.title}>
        {entry.name}
      </Text>
    }
    trailingAccessory={
      <AppIcon
        color={appTheme.colors.textFaint}
        name="chevron-right"
        size={CHEVRON_SIZE}
      />
    }
  />
);

type FolderBrowserItemRowProps<Item> = {
  entry: FolderBrowserItemEntry<Item>;
  icon: AppIconName;
  /** Listed for context only (a file in a folder picker). */
  isDisabled: boolean;
  onPress?: (entry: FolderBrowserItemEntry<Item>) => void;
};

export const FolderBrowserItemRow = <Item,>({
  entry,
  icon,
  isDisabled,
  onPress,
}: FolderBrowserItemRowProps<Item>) => (
  <ExplorerListRow
    accessibilityLabel={entry.name}
    disabled={isDisabled || onPress === undefined}
    leadingIcon={
      <AppIcon
        color={appTheme.colors.icon}
        name={icon}
        size={LEADING_GLYPH_SIZE}
      />
    }
    metadata={metaLine(entry.meta ?? [])}
    onPress={onPress ? () => onPress(entry) : undefined}
    title={
      <Text numberOfLines={1} style={styles.title}>
        {entry.name}
      </Text>
    }
  />
);

const styles = StyleSheet.create({
  title: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
});
