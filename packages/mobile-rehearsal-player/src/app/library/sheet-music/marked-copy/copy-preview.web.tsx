import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import { release } from './copy-pages';
import type { CopyCanvas } from './copy-types';

// The app's TypeScript config carries no DOM library.
type Host = { replaceChildren(...nodes: unknown[]): void };
type Styled = { style: { cssText: string } };

// The page fills the preview's width; a border would be lost on white paper.
const PAGE_STYLE = `display:block;width:100%;height:auto;margin-bottom:${appTheme.space.sm}px;`;

/** The pages as they will be saved. */
export const CopyPreview = ({ pages }: { pages: readonly CopyCanvas[] }) => {
  const [host, setHost] = useState<Host | null>(null);

  useEffect(() => {
    pages.forEach((page) => {
      (page as unknown as Styled).style.cssText = PAGE_STYLE;
    });
    host?.replaceChildren(...pages);
  }, [host, pages]);

  useEffect(() => () => pages.forEach(release), [pages]);

  return (
    <View
      accessibilityLabel="The page that will be saved"
      accessibilityRole="image"
      ref={(node) => setHost(node as unknown as Host | null)}
      style={styles.pages}
    />
  );
};

const styles = StyleSheet.create({
  pages: {
    width: '100%',
  },
});
